import { execute } from './goal';
import { makeCtx } from '../../__testutils__/makeCtx';

// ─── backlog ──────────────────────────────────────────────────────────────────

test('backlog POSTs to goals/{id}/backlog with no body', async () => {
  const ctx = makeCtx({
    params: { operation: 'backlog', goalId: 'g-1' },
    httpResponses: [{}],
  });
  await execute.call(ctx, 'backlog', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('POST');
  expect(call.url).toMatch(/goals\/g-1\/backlog/);
  expect(call.body).toBeUndefined();
});

test('backlog throws when goalId is missing', async () => {
  const ctx = makeCtx({ params: { operation: 'backlog', goalId: '' } });
  await expect(execute.call(ctx, 'backlog', 0)).rejects.toThrow(/goalId/i);
});

// ─── unbacklog ────────────────────────────────────────────────────────────────

test('unbacklog DELETEs goals/{id}/backlog and returns success', async () => {
  const ctx = makeCtx({
    params: { operation: 'unbacklog', goalId: 'g-2' },
    httpResponses: [null],
  });
  const out = await execute.call(ctx, 'unbacklog', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('DELETE');
  expect(call.url).toMatch(/goals\/g-2\/backlog/);
  expect(out[0].json).toEqual({ success: true, id: 'g-2' });
});

test('unbacklog throws when goalId is missing', async () => {
  const ctx = makeCtx({ params: { operation: 'unbacklog', goalId: '' } });
  await expect(execute.call(ctx, 'unbacklog', 0)).rejects.toThrow(/goalId/i);
});

// ─── listCheckIns ─────────────────────────────────────────────────────────────

test('listCheckIns GETs goals/{id}/check_ins with page[size] limit', async () => {
  const ctx = makeCtx({
    params: { operation: 'listCheckIns', goalId: 'g-3', returnAll: false, limit: 10 },
    httpResponses: [
      {
        data: [
          { id: 'ci-1', type: 'goal_check_ins', attributes: { value: '80%' } },
          { id: 'ci-2', type: 'goal_check_ins', attributes: { value: '90%' } },
        ],
      },
    ],
  });
  const out = await execute.call(ctx, 'listCheckIns', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('GET');
  expect(call.url).toMatch(/goals\/g-3\/check_ins/);
  expect(call.qs['page[size]']).toBe(10);
  expect(out).toHaveLength(2);
  expect(out[0].json.value).toBe('80%');
  expect(out[0].json.id).toBe('ci-1');
});

test('listCheckIns throws when goalId is missing', async () => {
  const ctx = makeCtx({ params: { operation: 'listCheckIns', goalId: '', returnAll: false, limit: 50 } });
  await expect(execute.call(ctx, 'listCheckIns', 0)).rejects.toThrow(/goalId/i);
});

// ─── getCheckIn ───────────────────────────────────────────────────────────────

test('getCheckIn GETs goals/{id}/check_ins/{checkInId}', async () => {
  const ctx = makeCtx({
    params: { operation: 'getCheckIn', goalId: 'g-4', checkInId: 'ci-99' },
    httpResponses: [{ data: { id: 'ci-99', type: 'goal_check_ins', attributes: { value: '75%' } } }],
  });
  const out = await execute.call(ctx, 'getCheckIn', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('GET');
  expect(call.url).toMatch(/goals\/g-4\/check_ins\/ci-99/);
  expect(out[0].json.value).toBe('75%');
  expect(out[0].json.id).toBe('ci-99');
});

// ─── createCheckIn ────────────────────────────────────────────────────────────

test('createCheckIn POSTs to goals/{id}/check_ins with JSON:API body', async () => {
  const ctx = makeCtx({
    params: {
      operation: 'createCheckIn',
      goalId: 'g-5',
      value: '50%',
      note: 'Halfway there',
      date: '2024-03-31',
      fields: '{}',
    },
    httpResponses: [
      { data: { id: 'ci-new', type: 'goal_check_ins', attributes: { value: '50%' } } },
    ],
  });
  const out = await execute.call(ctx, 'createCheckIn', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('POST');
  expect(call.url).toMatch(/goals\/g-5\/check_ins/);
  // JSON:API body shape
  expect(call.body.data.type).toBe('goal_check_ins');
  expect(call.body.data.attributes.value).toBe('50%');
  expect(call.body.data.attributes.note).toBe('Halfway there');
  expect(call.body.data.attributes.date).toBe('2024-03-31');
  expect(out[0].json.id).toBe('ci-new');
});

test('createCheckIn merges fields JSON into attributes', async () => {
  const ctx = makeCtx({
    params: {
      operation: 'createCheckIn',
      goalId: 'g-5',
      value: '',
      note: '',
      date: '',
      fields: '{"custom_field":"yes"}',
    },
    httpResponses: [
      { data: { id: 'ci-x', type: 'goal_check_ins', attributes: {} } },
    ],
  });
  await execute.call(ctx, 'createCheckIn', 0);
  expect(ctx._calls[0].body.data.attributes.custom_field).toBe('yes');
});

test('createCheckIn throws when goalId is missing', async () => {
  const ctx = makeCtx({
    params: { operation: 'createCheckIn', goalId: '', value: '', note: '', date: '', fields: '{}' },
  });
  await expect(execute.call(ctx, 'createCheckIn', 0)).rejects.toThrow(/goalId/i);
});

// ─── updateCheckIn ────────────────────────────────────────────────────────────

test('updateCheckIn GETs ETag then PATCHes with If-Match header', async () => {
  const ctx = makeCtx({
    params: {
      operation: 'updateCheckIn',
      goalId: 'g-6',
      checkInId: 'ci-10',
      value: '60%',
      note: 'Updated',
      date: '2024-04-01',
      fields: '{}',
    },
    httpResponses: [
      // First call: GET with returnFullResponse → returns object with headers
      { headers: { etag: 'W/"abc123"' }, body: { data: {} } },
      // Second call: PATCH
      { data: { id: 'ci-10', type: 'goal_check_ins', attributes: { value: '60%' } } },
    ],
  });
  const out = await execute.call(ctx, 'updateCheckIn', 0);

  // First call: GET for ETag (returnFullResponse=true)
  expect(ctx._calls[0].method).toBe('GET');
  expect(ctx._calls[0].url).toMatch(/goals\/g-6\/check_ins\/ci-10/);
  expect(ctx._calls[0].returnFullResponse).toBe(true);

  // Second call: PATCH with If-Match
  expect(ctx._calls[1].method).toBe('PATCH');
  expect(ctx._calls[1].url).toMatch(/goals\/g-6\/check_ins\/ci-10/);
  expect(ctx._calls[1].headers['If-Match']).toBe('W/"abc123"');
  expect(ctx._calls[1].body.data.type).toBe('goal_check_ins');
  expect(ctx._calls[1].body.data.id).toBe('ci-10');
  expect(ctx._calls[1].body.data.attributes.value).toBe('60%');
  expect(out[0].json.value).toBe('60%');
});

test('updateCheckIn throws when goalId is missing', async () => {
  const ctx = makeCtx({
    params: { operation: 'updateCheckIn', goalId: '', checkInId: 'ci-10', value: '', note: '', date: '', fields: '{}' },
  });
  await expect(execute.call(ctx, 'updateCheckIn', 0)).rejects.toThrow(/goalId/i);
});

test('updateCheckIn throws when checkInId is missing', async () => {
  const ctx = makeCtx({
    params: { operation: 'updateCheckIn', goalId: 'g-6', checkInId: '', value: '', note: '', date: '', fields: '{}' },
  });
  await expect(execute.call(ctx, 'updateCheckIn', 0)).rejects.toThrow(/checkInId/i);
});

// ─── deleteCheckIn ────────────────────────────────────────────────────────────

test('deleteCheckIn DELETEs goals/{id}/check_ins/{checkInId} and returns success', async () => {
  const ctx = makeCtx({
    params: { operation: 'deleteCheckIn', goalId: 'g-7', checkInId: 'ci-20' },
    httpResponses: [null],
  });
  const out = await execute.call(ctx, 'deleteCheckIn', 0);
  const call = ctx._calls[0];
  expect(call.method).toBe('DELETE');
  expect(call.url).toMatch(/goals\/g-7\/check_ins\/ci-20/);
  expect(out[0].json).toEqual({ success: true, id: 'ci-20' });
});

// ─── delegation: generic op goes to executeGeneric ───────────────────────────

test('getAll delegates to executeGeneric and hits GET /goals', async () => {
  const ctx = makeCtx({
    params: { operation: 'getAll', returnAll: false, limit: 5, filters: {}, options: {} },
    httpResponses: [{ data: [{ id: 'g-a', type: 'goals', attributes: { title: 'Q1 Rock' } }] }],
  });
  const out = await execute.call(ctx, 'getAll', 0);
  expect(ctx._calls[0].method).toBe('GET');
  expect(ctx._calls[0].url).toMatch(/\/goals/);
  expect(out).toHaveLength(1);
  expect(out[0].json.title).toBe('Q1 Rock');
});

test('get delegates to executeGeneric and hits GET /goals/{id}', async () => {
  const ctx = makeCtx({
    params: { operation: 'get', goalId: 'g-b', options: {} },
    httpResponses: [{ data: { id: 'g-b', type: 'goals', attributes: { title: 'Annual Goal' } } }],
  });
  const out = await execute.call(ctx, 'get', 0);
  expect(ctx._calls[0].method).toBe('GET');
  expect(ctx._calls[0].url).toMatch(/goals\/g-b/);
  expect(out[0].json.title).toBe('Annual Goal');
});

// ─── unknown op throws ────────────────────────────────────────────────────────

test('unknown operation throws NodeOperationError', async () => {
  const ctx = makeCtx({ params: { operation: 'unknownGoalOp' } });
  await expect(execute.call(ctx, 'unknownGoalOp', 0)).rejects.toThrow(/unknownGoalOp/i);
});
