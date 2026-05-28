import {
  IDataObject,
  IExecuteFunctions,
  IExecuteSingleFunctions,
  IHookFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  ILoadOptionsFunctions,
  IPollFunctions,
  NodeOperationError,
  sleep as n8nSleep,
} from 'n8n-workflow';
import { toNodeError } from './errors';

export type StretyCtx =
  | IExecuteFunctions
  | IExecuteSingleFunctions
  | ILoadOptionsFunctions
  | IPollFunctions
  | IHookFunctions;

const BASE_URL = 'https://2.strety.com';
const MAX_RETRIES = 3;
const MAX_PAGES = 200;

/** Injectable sleep for 429 retry (default: real sleep; tests can inject a no-op). */
export type SleepFn = (ms: number) => Promise<void>;
// Use n8n-workflow's sleep utility to avoid the community-node ban on bare `setTimeout`.
const defaultSleep: SleepFn = n8nSleep;

/**
 * Core HTTP transport for all Strety API requests.
 *
 * - URL: BASE_URL/api/v1/<resource> (leading slashes on resource are stripped).
 * - Auth: delegates to n8n httpRequestWithAuthentication('stretyOAuth2Api', …).
 * - Headers: always includes Accept: application/vnd.api+json; adds Content-Type
 *   for write requests when a body is provided.
 * - 429 retry: respects Retry-After header (capped at 60s), up to MAX_RETRIES.
 * - Error mapping: JSON:API error envelope → NodeApiError / NodeOperationError.
 *
 * @param _sleep  Injectable sleep function (for testing). Uses setTimeout by default.
 */
export async function stretyApiRequest(
  this: StretyCtx,
  method: IHttpRequestMethods,
  resource: string,
  qs: IDataObject = {},
  body?: IDataObject,
  opts: { returnFullResponse?: boolean; headers?: IDataObject } = {},
  _sleep: SleepFn = defaultSleep,
): Promise<unknown> {
  const url = `${BASE_URL}/api/v1/${String(resource).replace(/^\/+/, '')}`;

  const headers: IDataObject = {
    Accept: 'application/vnd.api+json',
    ...(body !== undefined ? { 'Content-Type': 'application/vnd.api+json' } : {}),
    ...(opts.headers ?? {}),
  };

  const options: IHttpRequestOptions = {
    method,
    url,
    qs,
    json: true,
    headers,
  };

  if (body !== undefined) {
    options.body = body;
  }

  if (opts.returnFullResponse) {
    options.returnFullResponse = true;
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await this.helpers.httpRequestWithAuthentication.call(
        this,
        'stretyOAuth2Api',
        options,
      );
    } catch (error) {
      const err = error as { response?: { status?: number; headers?: Record<string, string> } };
      if (err.response?.status === 429 && attempt < MAX_RETRIES) {
        const retryAfter = err.response.headers?.['retry-after'] ?? err.response.headers?.['Retry-After'];
        const delaySec = Math.min(Number(retryAfter) || 1, 60);
        await _sleep(delaySec * 1000);
        lastError = error;
        continue;
      }
      throw toNodeError(this, error);
    }
  }
  // exhausted retries on 429
  throw toNodeError(this, lastError);
}

/**
 * GET a single resource with returnFullResponse to capture the ETag header.
 *
 * @returns The etag string (e.g. 'W/"abc123"')
 * @throws NodeOperationError when no etag header is present.
 */
export async function stretyGetETag(this: StretyCtx, resource: string): Promise<string> {
  const resp = (await stretyApiRequest.call(
    this,
    'GET',
    resource,
    {},
    undefined,
    { returnFullResponse: true },
  )) as { headers?: Record<string, string> };

  const etag = resp.headers?.etag ?? resp.headers?.ETag;
  if (!etag) {
    throw new NodeOperationError(
      (this as IExecuteFunctions).getNode(),
      'No ETag returned; cannot update. Ensure the resource exists and the API returns an ETag header.',
    );
  }
  return etag;
}

/**
 * Fetch all pages of a JSON:API list endpoint.
 *
 * Pagination strategy:
 *   1. If response has links.next (non-null), continue — increment page[number].
 *   2. If returned page length < pageSize, assume last page and stop.
 *   3. Safety cap: NodeOperationError after MAX_PAGES (200) pages.
 *
 * Returns raw resource items (NOT flattened — caller flattens via flattenResource).
 */
export async function stretyApiRequestAllItems(
  this: StretyCtx,
  resource: string,
  qs: IDataObject = {},
  pageSize = 50,
): Promise<IDataObject[]> {
  const out: IDataObject[] = [];
  let pageNumber = 1;

  for (;;) {
    if (pageNumber > MAX_PAGES) {
      throw new NodeOperationError(
        (this as IExecuteFunctions).getNode(),
        `Strety returned more than ${MAX_PAGES} pages. Add filters to narrow the result set.`,
      );
    }

    const pageQs: IDataObject = {
      ...qs,
      'page[size]': pageSize,
      'page[number]': pageNumber,
    };

    const resp = (await stretyApiRequest.call(this, 'GET', resource, pageQs)) as {
      data?: IDataObject[];
      links?: { next?: string | null };
    };

    const items = resp.data ?? [];
    out.push(...items);

    // Stop conditions (evaluated in priority order):
    // 1. links.next present and non-null → there is a next page
    const hasNext = resp.links !== undefined && resp.links.next != null;
    // 2. Short page (fewer items than pageSize) → last page
    const shortPage = items.length < pageSize;

    if (hasNext) {
      // API confirms there is a next page — follow it
      pageNumber++;
      continue;
    }

    // No links.next: stop if short page, otherwise fetch one more to be safe
    if (shortPage) break;

    // Full page with no links.next — advance one more page to check
    pageNumber++;
  }

  return out;
}
