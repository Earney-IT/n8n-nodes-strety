import type {
	IDataObject,
	IExecuteFunctions,
	IExecuteSingleFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IPollFunctions,
} from 'n8n-workflow';

type StretyCtx =
	| IExecuteFunctions
	| IExecuteSingleFunctions
	| ILoadOptionsFunctions
	| IPollFunctions
	| IHookFunctions;

const BASE_URL = 'https://2.strety.com';

/**
 * Make an authenticated request to the Strety API.
 *
 * Strety uses JSON:API format — responses are wrapped in { data, included?, meta, links }.
 * List endpoints support filter[field]=value query params and page-based pagination via
 * meta/links.
 *
 * TODO: Add ETag support for PATCH operations:
 *   1. GET the resource with returnFullResponse:true to capture the `etag` response header.
 *   2. Send `If-Match: <etag>` on the subsequent PATCH request.
 *
 * TODO: Add 429 rate-limit handling — Strety allows 10 req/10s per app; retry after
 *   the `Retry-After` header value on HTTP 429.
 *
 * TODO: Add JSON:API pagination helper (follow links.next until exhausted).
 */
export async function stretyApiRequest(
	this: StretyCtx,
	method: IHttpRequestMethods,
	resource: string,
	qs: IDataObject = {},
	body?: IDataObject,
): Promise<unknown> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}/api/v1/${resource}`,
		qs,
		json: true,
	};

	if (body !== undefined && Object.keys(body).length > 0) {
		options.body = body;
	}

	return this.helpers.httpRequestWithAuthentication.call(this, 'stretyOAuth2Api', options);
}
