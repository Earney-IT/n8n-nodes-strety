import { dispatch } from './dispatch';
import { makeCtx } from '../__testutils__/makeCtx';

// ─── Non-special resource routes to executeGeneric ───────────────────────────

test('routes a non-special resource (todo getAll) to executeGeneric → GET /todos', async () => {
  const ctx = makeCtx({
    params: { resource: 'todo', operation: 'getAll', returnAll: false, limit: 5, filters: {}, options: {} },
    httpResponses: [{ data: [{ id: 't1', type: 'todos', attributes: { title: 'Buy milk' } }] }],
  });
  const out = await dispatch.call(ctx, 0);
  expect(out).toHaveLength(1);
  expect(ctx._calls[0].url).toMatch(/\/todos/);
  expect(ctx._calls[0].method).toBe('GET');
});

// ─── Special resource routes to its handler ───────────────────────────────────

test('routes goal backlog to the goals special handler → POST /goals/{id}/backlog', async () => {
  const ctx = makeCtx({
    params: {
      resource: 'goal',
      operation: 'backlog',
      goalId: 'g-abc',
    },
    httpResponses: [{}],
  });
  const out = await dispatch.call(ctx, 0);
  expect(out).toHaveLength(1);
  expect(ctx._calls[0].url).toMatch(/goals\/g-abc\/backlog/);
  expect(ctx._calls[0].method).toBe('POST');
});

test('routes metric createCheckIn to the metrics special handler → POST /metrics/{id}/check_ins', async () => {
  const ctx = makeCtx({
    params: {
      resource: 'metric',
      operation: 'createCheckIn',
      metricId: 'm-xyz',
      value: '10',
      date: '2024-01-01',
      note: '',
      fields: '{}',
    },
    httpResponses: [
      { data: { id: 'mc-new', type: 'metric_check_ins', attributes: { value: '10' } } },
    ],
  });
  const out = await dispatch.call(ctx, 0);
  expect(out).toHaveLength(1);
  expect(ctx._calls[0].url).toMatch(/metrics\/m-xyz\/check_ins/);
  expect(ctx._calls[0].method).toBe('POST');
});

test('routes goal getAll (generic) to executeGeneric via handler delegation', async () => {
  const ctx = makeCtx({
    params: { resource: 'goal', operation: 'getAll', returnAll: false, limit: 3, filters: {}, options: {} },
    httpResponses: [{ data: [{ id: 'g-1', type: 'goals', attributes: { title: 'Rock 1' } }] }],
  });
  const out = await dispatch.call(ctx, 0);
  expect(out).toHaveLength(1);
  expect(ctx._calls[0].url).toMatch(/\/goals/);
});

// ─── Unknown resource throws ──────────────────────────────────────────────────

test('unknown resource throws NodeOperationError with Unsupported resource message', async () => {
  const ctx = makeCtx({
    params: { resource: 'unknownResourceXYZ', operation: 'getAll' },
  });
  await expect(dispatch.call(ctx, 0)).rejects.toThrow(/Unsupported resource/);
});
