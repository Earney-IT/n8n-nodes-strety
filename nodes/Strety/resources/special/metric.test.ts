import { execute } from './metric';
import { makeCtx } from '../../__testutils__/makeCtx';

// ─── listCheckIns ─────────────────────────────────────────────────────────────

test('listCheckIns GETs metrics/{id}/check_ins with page[size] limit', async () => {
  const ctx = makeCtx({
    params: { operation: 'listCheckIns', metricId: 'm-1', returnAll: false, limit: 20 },
    httpResponses: [
      {
        data: [
          { id: 'mc-1', type: 'metric_check_ins', attributes: { value: '42' } },
          { id: 'mc-2', type: 'metric_check_ins', attributes: { value: '55' } },
        ],
      },
    ],
  });
  const out = await execute.call(ctx, 'listCheckIns', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('GET');
  expect(call.url).toMatch(/metrics\/m-1\/check_ins/);
  expect(call.qs['page[size]']).toBe(20);
  expect(out).toHaveLength(2);
  expect(out[0].json.value).toBe('42');
  expect(out[0].json.id).toBe('mc-1');
});

test('listCheckIns throws when metricId is missing', async () => {
  const ctx = makeCtx({ params: { operation: 'listCheckIns', metricId: '', returnAll: false, limit: 50 } });
  await expect(execute.call(ctx, 'listCheckIns', 0)).rejects.toThrow(/metricId/i);
});

// ─── getCheckIn ───────────────────────────────────────────────────────────────

test('getCheckIn GETs metrics/{id}/check_ins/{checkInId}', async () => {
  const ctx = makeCtx({
    params: { operation: 'getCheckIn', metricId: 'm-2', checkInId: 'mc-5' },
    httpResponses: [{ data: { id: 'mc-5', type: 'metric_check_ins', attributes: { value: '88' } } }],
  });
  const out = await execute.call(ctx, 'getCheckIn', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('GET');
  expect(call.url).toMatch(/metrics\/m-2\/check_ins\/mc-5/);
  expect(out[0].json.value).toBe('88');
  expect(out[0].json.id).toBe('mc-5');
});

// ─── createCheckIn ────────────────────────────────────────────────────────────

test('createCheckIn POSTs to metrics/{id}/check_ins with JSON:API body', async () => {
  const ctx = makeCtx({
    params: {
      operation: 'createCheckIn',
      metricId: 'm-3',
      value: '12.5',
      date: '2024-03-31',
      note: 'On track',
      fields: '{}',
    },
    httpResponses: [
      { data: { id: 'mc-new', type: 'metric_check_ins', attributes: { value: '12.5' } } },
    ],
  });
  const out = await execute.call(ctx, 'createCheckIn', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('POST');
  expect(call.url).toMatch(/metrics\/m-3\/check_ins/);
  expect(call.body.data.type).toBe('metric_check_ins');
  expect(call.body.data.attributes.value).toBe('12.5');
  expect(call.body.data.attributes.date).toBe('2024-03-31');
  expect(call.body.data.attributes.note).toBe('On track');
  expect(out[0].json.id).toBe('mc-new');
});

test('createCheckIn merges fields JSON into attributes', async () => {
  const ctx = makeCtx({
    params: {
      operation: 'createCheckIn',
      metricId: 'm-3',
      value: '',
      date: '',
      note: '',
      fields: '{"extra_field":"extra_val"}',
    },
    httpResponses: [
      { data: { id: 'mc-x', type: 'metric_check_ins', attributes: {} } },
    ],
  });
  await execute.call(ctx, 'createCheckIn', 0);
  expect(ctx._calls[0].body.data.attributes.extra_field).toBe('extra_val');
});

test('createCheckIn throws when metricId is missing', async () => {
  const ctx = makeCtx({
    params: { operation: 'createCheckIn', metricId: '', value: '', date: '', note: '', fields: '{}' },
  });
  await expect(execute.call(ctx, 'createCheckIn', 0)).rejects.toThrow(/metricId/i);
});

// ─── updateCheckIn ────────────────────────────────────────────────────────────

test('updateCheckIn GETs ETag then PATCHes with If-Match header', async () => {
  const ctx = makeCtx({
    params: {
      operation: 'updateCheckIn',
      metricId: 'm-4',
      checkInId: 'mc-10',
      value: '99',
      date: '2024-04-01',
      note: '',
      fields: '{}',
    },
    httpResponses: [
      { headers: { etag: 'W/"xyz789"' }, body: { data: {} } },
      { data: { id: 'mc-10', type: 'metric_check_ins', attributes: { value: '99' } } },
    ],
  });
  const out = await execute.call(ctx, 'updateCheckIn', 0);

  expect(ctx._calls[0].method).toBe('GET');
  expect(ctx._calls[0].url).toMatch(/metrics\/m-4\/check_ins\/mc-10/);
  expect(ctx._calls[0].returnFullResponse).toBe(true);

  expect(ctx._calls[1].method).toBe('PATCH');
  expect(ctx._calls[1].url).toMatch(/metrics\/m-4\/check_ins\/mc-10/);
  expect(ctx._calls[1].headers['If-Match']).toBe('W/"xyz789"');
  expect(ctx._calls[1].body.data.type).toBe('metric_check_ins');
  expect(ctx._calls[1].body.data.id).toBe('mc-10');
  expect(ctx._calls[1].body.data.attributes.value).toBe('99');
  expect(out[0].json.value).toBe('99');
});

test('updateCheckIn throws when metricId is missing', async () => {
  const ctx = makeCtx({
    params: { operation: 'updateCheckIn', metricId: '', checkInId: 'mc-10', value: '', date: '', note: '', fields: '{}' },
  });
  await expect(execute.call(ctx, 'updateCheckIn', 0)).rejects.toThrow(/metricId/i);
});

test('updateCheckIn throws when checkInId is missing', async () => {
  const ctx = makeCtx({
    params: { operation: 'updateCheckIn', metricId: 'm-4', checkInId: '', value: '', date: '', note: '', fields: '{}' },
  });
  await expect(execute.call(ctx, 'updateCheckIn', 0)).rejects.toThrow(/checkInId/i);
});

// ─── deleteCheckIn ────────────────────────────────────────────────────────────

test('deleteCheckIn DELETEs metrics/{id}/check_ins/{checkInId} and returns success', async () => {
  const ctx = makeCtx({
    params: { operation: 'deleteCheckIn', metricId: 'm-5', checkInId: 'mc-30' },
    httpResponses: [null],
  });
  const out = await execute.call(ctx, 'deleteCheckIn', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('DELETE');
  expect(call.url).toMatch(/metrics\/m-5\/check_ins\/mc-30/);
  expect(out[0].json).toEqual({ success: true, id: 'mc-30' });
});

// ─── delegation: generic op goes to executeGeneric ───────────────────────────

test('getAll delegates to executeGeneric and hits GET /metrics', async () => {
  const ctx = makeCtx({
    params: { operation: 'getAll', returnAll: false, limit: 5, filters: {}, options: {} },
    httpResponses: [{ data: [{ id: 'm-a', type: 'metrics', attributes: { name: 'Revenue' } }] }],
  });
  const out = await execute.call(ctx, 'getAll', 0);
  expect(ctx._calls[0].method).toBe('GET');
  expect(ctx._calls[0].url).toMatch(/\/metrics/);
  expect(out).toHaveLength(1);
  expect(out[0].json.name).toBe('Revenue');
});

// ─── unknown op throws ────────────────────────────────────────────────────────

test('unknown operation throws NodeOperationError', async () => {
  const ctx = makeCtx({ params: { operation: 'unknownMetricOp' } });
  await expect(execute.call(ctx, 'unknownMetricOp', 0)).rejects.toThrow(/unknownMetricOp/i);
});
