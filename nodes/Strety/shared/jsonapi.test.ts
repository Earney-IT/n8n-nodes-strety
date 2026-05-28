import { flattenResource, buildJsonApiBody, buildFilterQs } from './jsonapi';

// ─── flattenResource ──────────────────────────────────────────────────────────

test('flattenResource lifts attributes into top level (no case conversion)', () => {
  const item = {
    id: '1',
    type: 'todos',
    attributes: { title: 'Buy milk', due_date: '2025-01-01', assignee_id: '42' },
  };
  const flat = flattenResource(item);
  expect(flat.id).toBe('1');
  expect(flat.type).toBe('todos');
  expect(flat.title).toBe('Buy milk');
  expect(flat.due_date).toBe('2025-01-01');
  expect(flat.assignee_id).toBe('42');
});

test('flattenResource keeps relationships key', () => {
  const item = {
    id: '2',
    type: 'todos',
    attributes: { title: 'Task' },
    relationships: { assignee: { data: { id: '5', type: 'people' } } },
  };
  const flat = flattenResource(item);
  expect(flat.relationships).toEqual({ assignee: { data: { id: '5', type: 'people' } } });
});

test('flattenResource: id and type win over attribute keys of same name', () => {
  // If attributes had a key called "id" or "type" it must be overwritten by real id/type
  const item = {
    id: 'real-id',
    type: 'real-type',
    attributes: { id: 'attr-id', type: 'attr-type', title: 'x' },
  };
  const flat = flattenResource(item);
  expect(flat.id).toBe('real-id');
  expect(flat.type).toBe('real-type');
});

test('flattenResource handles no relationships (omits key)', () => {
  const item = { id: '3', type: 'todos', attributes: { title: 'x' } };
  const flat = flattenResource(item);
  expect('relationships' in flat).toBe(false);
});

test('flattenResource returns empty object for null/undefined input', () => {
  expect(flattenResource(null)).toEqual({});
  expect(flattenResource(undefined)).toEqual({});
});

test('flattenResource handles empty attributes', () => {
  const item = { id: '4', type: 'todos', attributes: {} };
  const flat = flattenResource(item);
  expect(flat.id).toBe('4');
  expect(flat.type).toBe('todos');
});

// ─── buildJsonApiBody ─────────────────────────────────────────────────────────

test('buildJsonApiBody returns correct shape without id or relationships', () => {
  const body = buildJsonApiBody('todos', { title: 'New todo', due_date: '2025-06-01' });
  expect(body).toEqual({
    data: {
      type: 'todos',
      attributes: { title: 'New todo', due_date: '2025-06-01' },
    },
  });
});

test('buildJsonApiBody includes id when provided', () => {
  const body = buildJsonApiBody('todos', { title: 'Updated' }, undefined, '99');
  expect((body.data as any).id).toBe('99');
});

test('buildJsonApiBody includes relationships when provided', () => {
  const rels = { assignee: { data: { id: '7', type: 'people' } } };
  const body = buildJsonApiBody('todos', { title: 'With rel' }, rels);
  expect((body.data as any).relationships).toEqual(rels);
});

test('buildJsonApiBody omits relationships key when not provided', () => {
  const body = buildJsonApiBody('todos', { title: 'No rel' });
  expect('relationships' in (body.data as any)).toBe(false);
});

test('buildJsonApiBody omits id key when not provided', () => {
  const body = buildJsonApiBody('todos', { title: 'No id' });
  expect('id' in (body.data as any)).toBe(false);
});

// ─── buildFilterQs ────────────────────────────────────────────────────────────

test('buildFilterQs returns empty object for empty/missing filters', () => {
  expect(buildFilterQs({})).toEqual({});
  expect(buildFilterQs(undefined)).toEqual({});
  expect(buildFilterQs()).toEqual({});
});

test('buildFilterQs uses bracket notation for each key', () => {
  const qs = buildFilterQs({ completed: false, assignee_id: '42' });
  expect(qs['filter[completed]']).toBe(false);
  expect(qs['filter[assignee_id]']).toBe('42');
});

test('buildFilterQs skips undefined and empty-string values', () => {
  const qs = buildFilterQs({ title: 'Test', deleted: undefined, note: '' });
  expect('filter[deleted]' in qs).toBe(false);
  expect('filter[note]' in qs).toBe(false);
  expect(qs['filter[title]']).toBe('Test');
});

test('buildFilterQs handles numeric and boolean values', () => {
  const qs = buildFilterQs({ priority: 1, active: true });
  expect(qs['filter[priority]']).toBe(1);
  expect(qs['filter[active]']).toBe(true);
});
