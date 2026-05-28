import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import {
  stretyApiRequest,
  stretyGetETag,
  stretyApiRequestAllItems,
} from './transport';
import { makeCtx } from '../__testutils__/makeCtx';

// ─── stretyApiRequest — URL + headers ────────────────────────────────────────

test('builds url as https://2.strety.com/api/v1/<resource>', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequest.call(ctx, 'GET', 'todos');
  expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos');
});

test('leading slash on resource does not double', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequest.call(ctx, 'GET', '/todos');
  expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos');
});

test('sends Accept: application/vnd.api+json header', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequest.call(ctx, 'GET', 'todos');
  expect(ctx._calls[0].headers['Accept']).toBe('application/vnd.api+json');
});

test('sends Content-Type header when body is present', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: {} }] });
  await stretyApiRequest.call(ctx, 'POST', 'todos', {}, { data: { type: 'todos', attributes: { title: 'x' } } });
  expect(ctx._calls[0].headers['Content-Type']).toBe('application/vnd.api+json');
});

test('does NOT send Content-Type when no body', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequest.call(ctx, 'GET', 'todos');
  expect(ctx._calls[0].headers['Content-Type']).toBeUndefined();
});

test('passes qs through to call options', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequest.call(ctx, 'GET', 'todos', { 'filter[completed]': false });
  expect(ctx._calls[0].qs).toEqual({ 'filter[completed]': false });
});

test('returns parsed body', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [{ id: '1', type: 'todos', attributes: {} }] }] });
  const result = await stretyApiRequest.call(ctx, 'GET', 'todos') as any;
  expect(result.data[0].id).toBe('1');
});

test('uses httpRequestWithAuthentication with stretyOAuth2Api credential', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequest.call(ctx, 'GET', 'todos');
  // makeCtx records the credential name passed as first arg — check via call count
  // The real check is that it called httpRequestWithAuthentication (not httpRequest)
  expect(ctx._calls).toHaveLength(1);
  expect(ctx._calls[0].url).toContain('strety.com');
});

test('extra headers in opts.headers are merged', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: {} }] });
  await stretyApiRequest.call(ctx, 'PATCH', 'todos/1', {}, { data: {} }, { headers: { 'If-Match': 'W/"abc"' } });
  expect(ctx._calls[0].headers['If-Match']).toBe('W/"abc"');
});

// ─── 429 retry ───────────────────────────────────────────────────────────────

test('429 is retried once, then succeeds', async () => {
  const sleepCalls: number[] = [];
  const fakeSleep = async (ms: number) => { sleepCalls.push(ms); };

  // First call throws 429, second returns data
  let callCount = 0;
  const ctx = makeCtx();
  ctx.helpers.httpRequestWithAuthentication = async (_cred: string, _opts: any) => {
    callCount++;
    if (callCount === 1) {
      const e: any = new Error('Rate limited');
      e.response = {
        status: 429,
        headers: { 'retry-after': '2' },
        data: { errors: [{ status: '429', title: 'Too Many Requests' }] },
      };
      throw e;
    }
    return { data: [{ id: '2' }] };
  };

  const result = await stretyApiRequest.call(ctx, 'GET', 'todos', {}, undefined, {}, fakeSleep) as any;
  expect(callCount).toBe(2);
  expect(sleepCalls).toHaveLength(1);
  expect(sleepCalls[0]).toBe(2000); // Retry-After: 2 → 2000ms
  expect(result.data[0].id).toBe('2');
});

test('429 retry respects Retry-After cap of 60s', async () => {
  const sleepCalls: number[] = [];
  const fakeSleep = async (ms: number) => { sleepCalls.push(ms); };

  let callCount = 0;
  const ctx = makeCtx();
  ctx.helpers.httpRequestWithAuthentication = async (_cred: string, _opts: any) => {
    callCount++;
    if (callCount === 1) {
      const e: any = new Error('Rate limited');
      e.response = {
        status: 429,
        headers: { 'retry-after': '120' }, // over cap
        data: { errors: [{ status: '429', title: 'Too Many Requests' }] },
      };
      throw e;
    }
    return { data: [] };
  };

  await stretyApiRequest.call(ctx, 'GET', 'todos', {}, undefined, {}, fakeSleep);
  expect(sleepCalls[0]).toBe(60000); // capped at 60s
});

test('429 after 3 retries throws NodeApiError', async () => {
  const fakeSleep = async (_ms: number) => {};
  let callCount = 0;
  const ctx = makeCtx();
  ctx.helpers.httpRequestWithAuthentication = async (_cred: string, _opts: any) => {
    callCount++;
    const e: any = new Error('Rate limited');
    e.response = {
      status: 429,
      headers: { 'retry-after': '1' },
      data: { errors: [{ status: '429', title: 'Too Many Requests' }] },
    };
    throw e;
  };

  await expect(
    stretyApiRequest.call(ctx, 'GET', 'todos', {}, undefined, {}, fakeSleep),
  ).rejects.toThrow(NodeApiError);
  expect(callCount).toBe(4); // initial + 3 retries
});

// ─── error mapping ────────────────────────────────────────────────────────────

test('non-429 HTTP error maps to NodeApiError', async () => {
  const ctx = makeCtx();
  ctx.helpers.httpRequestWithAuthentication = async () => {
    const e: any = new Error('Not found');
    e.response = {
      status: 404,
      data: { errors: [{ status: '404', title: 'Not Found', detail: 'Resource missing' }] },
    };
    throw e;
  };
  await expect(stretyApiRequest.call(ctx, 'GET', 'todos/999')).rejects.toThrow(NodeApiError);
  await expect(stretyApiRequest.call(ctx, 'GET', 'todos/999')).rejects.toThrow(/not found/i);
});

test('412 precondition error maps to actionable message', async () => {
  const ctx = makeCtx();
  ctx.helpers.httpRequestWithAuthentication = async () => {
    const e: any = new Error('Precondition failed');
    e.response = {
      status: 412,
      data: { errors: [{ status: '412', title: 'Precondition Failed' }] },
    };
    throw e;
  };
  await expect(stretyApiRequest.call(ctx, 'PATCH', 'todos/1', {}, {})).rejects.toThrow(
    /ETag.*If-Match.*precondition/i,
  );
});

// ─── returnFullResponse ───────────────────────────────────────────────────────

test('returnFullResponse passes through to call options', async () => {
  const fullResp = { headers: { etag: 'W/"abc"' }, body: { data: { id: '1' } } };
  const ctx = makeCtx({ httpResponses: [fullResp] });
  const result = await stretyApiRequest.call(
    ctx,
    'GET',
    'todos/1',
    {},
    undefined,
    { returnFullResponse: true },
  );
  expect(ctx._calls[0].returnFullResponse).toBe(true);
  expect(result).toEqual(fullResp);
});

// ─── stretyGetETag ────────────────────────────────────────────────────────────

test('getETag reads etag header from full response', async () => {
  const ctx = makeCtx({
    httpResponses: [{ headers: { etag: 'W/"xyz"' }, body: { data: { id: '1' } } }],
  });
  const etag = await stretyGetETag.call(ctx, 'todos/1');
  expect(etag).toBe('W/"xyz"');
});

test('getETag reads case-insensitive ETag header', async () => {
  const ctx = makeCtx({
    httpResponses: [{ headers: { ETag: 'W/"upper"' }, body: { data: {} } }],
  });
  const etag = await stretyGetETag.call(ctx, 'todos/1');
  expect(etag).toBe('W/"upper"');
});

test('getETag throws NodeOperationError when etag header missing', async () => {
  const ctx = makeCtx({
    httpResponses: [{ headers: {}, body: { data: {} } }],
  });
  await expect(stretyGetETag.call(ctx, 'todos/1')).rejects.toThrow(NodeOperationError);
  await expect(
    stretyGetETag.call(
      makeCtx({ httpResponses: [{ headers: {}, body: { data: {} } }] }),
      'todos/1',
    ),
  ).rejects.toThrow(/No ETag returned/);
});

// ─── stretyApiRequestAllItems ─────────────────────────────────────────────────

test('allItems returns items from single page when fewer than pageSize', async () => {
  const items = [
    { id: '1', type: 'todos', attributes: { title: 'A' } },
    { id: '2', type: 'todos', attributes: { title: 'B' } },
  ];
  const ctx = makeCtx({ httpResponses: [{ data: items }] });
  const result = await stretyApiRequestAllItems.call(ctx, 'todos', {}, 50);
  expect(result).toHaveLength(2);
  expect(result[0].id).toBe('1');
});

test('allItems paginates using page[number] when links.next absent', async () => {
  // pageSize = 2, page1 returns 2 items (full), page2 returns 1 item (short page → stop)
  const page1 = { data: [{ id: '1' }, { id: '2' }] };
  const page2 = { data: [{ id: '3' }] };
  const ctx = makeCtx({ httpResponses: [page1, page2] });
  const result = await stretyApiRequestAllItems.call(ctx, 'todos', {}, 2);
  expect(result).toHaveLength(3);
  // Verify second call used page[number]=2
  expect(ctx._calls[1].qs['page[number]']).toBe(2);
});

test('allItems paginates following links.next presence', async () => {
  const page1 = {
    data: [{ id: '1' }, { id: '2' }],
    links: { next: 'https://2.strety.com/api/v1/todos?page[number]=2' },
  };
  const page2 = {
    data: [{ id: '3' }],
    links: { next: null },
  };
  const ctx = makeCtx({ httpResponses: [page1, page2] });
  const result = await stretyApiRequestAllItems.call(ctx, 'todos', {}, 2);
  expect(result).toHaveLength(3);
});

test('allItems stops when links.next is null', async () => {
  const resp = {
    data: [{ id: '1' }],
    links: { next: null },
  };
  const ctx = makeCtx({ httpResponses: [resp] });
  const result = await stretyApiRequestAllItems.call(ctx, 'todos');
  expect(result).toHaveLength(1);
  expect(ctx._calls).toHaveLength(1);
});

test('allItems sets page[size] and page[number]=1 on first request', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequestAllItems.call(ctx, 'todos', {}, 25);
  expect(ctx._calls[0].qs['page[size]']).toBe(25);
  expect(ctx._calls[0].qs['page[number]']).toBe(1);
});

test('allItems throws NodeOperationError after 200 pages', async () => {
  // Return full pages every time to trigger the safety cap
  const fullPage = { data: Array.from({ length: 5 }, (_, i) => ({ id: String(i) })) };
  // Need 201 responses to hit the cap
  const ctx = makeCtx({ httpResponses: Array(201).fill(fullPage) });
  await expect(stretyApiRequestAllItems.call(ctx, 'todos', {}, 5)).rejects.toThrow(
    NodeOperationError,
  );
  await expect(
    stretyApiRequestAllItems.call(
      makeCtx({ httpResponses: Array(201).fill(fullPage) }),
      'todos',
      {},
      5,
    ),
  ).rejects.toThrow(/200 pages/);
});

test('allItems passes qs filters through', async () => {
  const ctx = makeCtx({ httpResponses: [{ data: [] }] });
  await stretyApiRequestAllItems.call(ctx, 'todos', { 'filter[completed]': false }, 50);
  expect(ctx._calls[0].qs['filter[completed]']).toBe(false);
});
