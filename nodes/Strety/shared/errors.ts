import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import type { INode, JsonObject } from 'n8n-workflow';

type MinimalCtx = { getNode: () => INode };

/**
 * Maps a raw HTTP/transport error to an n8n NodeApiError or NodeOperationError.
 *
 * Reads the JSON:API error envelope: { errors: [{ status, title, detail, code }] }.
 * Always throws — return type is `never`.
 *
 * Status-specific messages:
 *   401 → Authentication failed — reconnect the Strety OAuth credential
 *   403 → forbidden
 *   404 → not found
 *   412/428 → ETag/If-Match precondition failed — refetch the record and retry
 *   429 → rate limited
 *   else → Strety API error (<status>): <detail>
 *
 * No response at all → NodeOperationError.
 */
export function toNodeError(ctx: MinimalCtx, error: unknown): never {
  const err = error as {
    response?: {
      status?: number;
      data?: {
        errors?: Array<{ status?: string; title?: string; detail?: string; code?: string }>;
      };
    };
    message?: string;
  };

  if (err.response) {
    // Read status from response object (prefer numeric response.status)
    const status: number = err.response.status ?? 0;

    // Read detail/title from JSON:API envelope
    const first = err.response.data?.errors?.[0];
    const detail: string =
      (first?.detail ?? first?.title ?? err.message ?? 'No detail available');

    const errorObj = error as unknown as JsonObject;

    switch (status) {
      case 401:
        throw new NodeApiError(ctx.getNode(), errorObj, {
          message: `Authentication failed — reconnect the Strety OAuth credential. (${detail})`,
          httpCode: '401',
        });
      case 403:
        throw new NodeApiError(ctx.getNode(), errorObj, {
          message: `Strety API error (403): forbidden. (${detail})`,
          httpCode: '403',
        });
      case 404:
        throw new NodeApiError(ctx.getNode(), errorObj, {
          message: `Strety API error (404): not found. (${detail})`,
          httpCode: '404',
        });
      case 412:
      case 428:
        throw new NodeApiError(ctx.getNode(), errorObj, {
          message: `Strety API error (${status}): ETag/If-Match precondition failed — refetch the record and retry. (${detail})`,
          httpCode: String(status),
        });
      case 429:
        throw new NodeApiError(ctx.getNode(), errorObj, {
          message: `Strety API error (429): rate limited. (${detail})`,
          httpCode: '429',
        });
      default:
        throw new NodeApiError(ctx.getNode(), errorObj, {
          message: `Strety API error (${status}): ${detail}`,
          httpCode: String(status),
        });
    }
  }

  throw new NodeOperationError(
    ctx.getNode(),
    `Strety request failed: ${err?.message ?? 'No error message available'}`,
  );
}
