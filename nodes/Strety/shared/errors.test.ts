import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { toNodeError } from './errors';

const fakeNode = { name: 'Strety', type: 'strety', parameters: {} } as any;
const ctx = { getNode: () => fakeNode };

function apiError(status: number, detail?: string, title?: string) {
  const err: any = new Error(detail ?? 'Error');
  err.response = {
    status,
    data: {
      errors: [
        {
          status: String(status),
          title: title ?? 'Error',
          detail: detail ?? undefined,
          code: String(status),
        },
      ],
    },
  };
  return err;
}

// ─── JSON:API error envelope ──────────────────────────────────────────────────

test('401 → NodeApiError with Authentication failed message', () => {
  expect(() => toNodeError(ctx, apiError(401, 'Bad token'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(401, 'Bad token'))).toThrow(
    /Authentication failed.*reconnect/i,
  );
});

test('403 → NodeApiError with forbidden message', () => {
  expect(() => toNodeError(ctx, apiError(403, 'Access denied'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(403, 'Access denied'))).toThrow(/forbidden/i);
});

test('404 → NodeApiError with not found message', () => {
  expect(() => toNodeError(ctx, apiError(404, 'Resource missing'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(404, 'Resource missing'))).toThrow(/not found/i);
});

test('412 → NodeApiError with ETag/precondition message', () => {
  expect(() => toNodeError(ctx, apiError(412, 'Precondition failed'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(412, 'Precondition failed'))).toThrow(
    /ETag.*If-Match.*precondition/i,
  );
});

test('428 → NodeApiError with ETag/precondition message', () => {
  expect(() => toNodeError(ctx, apiError(428, 'Precondition required'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(428, 'Precondition required'))).toThrow(
    /ETag.*If-Match.*precondition/i,
  );
});

test('429 → NodeApiError with rate limited message', () => {
  expect(() => toNodeError(ctx, apiError(429, 'Too many requests'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(429, 'Too many requests'))).toThrow(/rate limited/i);
});

test('other status → NodeApiError with generic Strety API error message', () => {
  expect(() => toNodeError(ctx, apiError(500, 'Internal error'))).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, apiError(500, 'Internal error'))).toThrow(
    /Strety API error \(500\).*Internal error/i,
  );
});

test('uses title when detail is absent', () => {
  const err: any = new Error('error');
  err.response = {
    status: 422,
    data: {
      errors: [{ status: '422', title: 'Unprocessable Entity' }],
    },
  };
  expect(() => toNodeError(ctx, err)).toThrow(/Unprocessable Entity/);
});

test('falls back to error.message when no JSON:API envelope', () => {
  const err: any = new Error('Network timeout');
  err.response = { status: 503, data: {} };
  expect(() => toNodeError(ctx, err)).toThrow(NodeApiError);
  expect(() => toNodeError(ctx, err)).toThrow(/Network timeout|Strety API error \(503\)/);
});

// ─── No response (network error) ─────────────────────────────────────────────

test('no response → NodeOperationError', () => {
  const err = new Error('ECONNREFUSED');
  expect(() => toNodeError(ctx, err)).toThrow(NodeOperationError);
  // n8n NodeOperationError may reformat connection errors; just assert it throws
  expect(() => toNodeError(ctx, err)).toThrow();
});

test('no response and no message → NodeOperationError with fallback', () => {
  expect(() => toNodeError(ctx, {})).toThrow(NodeOperationError);
});
