import { executeGeneric } from './crud';
import { makeCtx } from '../__testutils__/makeCtx';
import { ResourceDescriptor } from '../registry/types';

// Descriptor for todos — the primary test resource
const todoDescriptor: ResourceDescriptor = {
	name: 'todo',
	displayName: 'Todo',
	jsonApiType: 'todos',
	path: 'todos',
	operations: ['getAll', 'get', 'create', 'update', 'delete'],
	fields: [
		{
			name: 'title',
			attribute: 'title',
			displayName: 'Title',
			type: 'string',
			required: true,
		},
		{
			name: 'due_date',
			attribute: 'due_date',
			displayName: 'Due Date',
			type: 'dateTime',
		},
		{
			name: 'assignee_id',
			attribute: 'assignee_id',
			displayName: 'Assignee',
			type: 'options',
			loadOptionsMethod: 'getPeople',
			relationship: { name: 'assignee', type: 'people' },
		},
	],
	filters: [
		{
			name: 'filterCompleted',
			attribute: 'completed',
			displayName: 'Completed',
			type: 'boolean',
		},
		{
			name: 'filterAssigneeId',
			attribute: 'assignee_id',
			displayName: 'Assignee',
			type: 'options',
			loadOptionsMethod: 'getPeople',
		},
	],
	includes: ['assignee', 'team'],
};

// ── create ─────────────────────────────────────────────────────────────────

test('create POSTs JSON:API body to /api/v1/todos and returns flattened resource', async () => {
	const responseData = {
		id: '42',
		type: 'todos',
		attributes: { title: 'x', due_date: null },
	};
	const ctx = makeCtx({
		params: { operation: 'create', title: 'x', due_date: '', filters: {}, options: {} },
		httpResponses: [{ data: responseData }],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].method).toBe('POST');
	expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos');
	expect(ctx._calls[0].body).toEqual({
		data: { type: 'todos', attributes: { title: 'x' } },
	});
	// flattened: attributes lifted + id and type
	expect(out[0].json).toMatchObject({ id: '42', type: 'todos', title: 'x' });
});

test('create skips optional fields with empty string value', async () => {
	const ctx = makeCtx({
		params: { operation: 'create', title: 'Test', due_date: '', filters: {}, options: {} },
		httpResponses: [{ data: { id: '1', type: 'todos', attributes: { title: 'Test' } } }],
	});
	await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].body).toEqual({ data: { type: 'todos', attributes: { title: 'Test' } } });
	expect(ctx._calls[0].body.data.attributes).not.toHaveProperty('due_date');
});

test('create includes required field even when value is empty string', async () => {
	const ctx = makeCtx({
		params: { operation: 'create', title: '', filters: {}, options: {} },
		httpResponses: [{ data: { id: '2', type: 'todos', attributes: { title: '' } } }],
	});
	await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].body.data.attributes).toHaveProperty('title', '');
});

test('create with relationship field builds relationships instead of attributes', async () => {
	const ctx = makeCtx({
		params: {
			operation: 'create',
			title: 'My todo',
			assignee_id: '99',
			filters: {},
			options: {},
		},
		httpResponses: [
			{
				data: {
					id: '5',
					type: 'todos',
					attributes: { title: 'My todo' },
					relationships: { assignee: { data: { id: '99', type: 'people' } } },
				},
			},
		],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);
	const body = ctx._calls[0].body;
	// assignee_id goes into relationships, NOT attributes
	expect(body.data.attributes).not.toHaveProperty('assignee_id');
	expect(body.data.relationships).toEqual({
		assignee: { data: { type: 'people', id: '99' } },
	});
	// flattened result keeps relationships
	expect(out[0].json).toHaveProperty('relationships');
});

// ── getAll ─────────────────────────────────────────────────────────────────

test('getAll with returnAll=false and limit=2 GETs todos with page[size]=2', async () => {
	const items = [
		{ id: '1', type: 'todos', attributes: { title: 'A' } },
		{ id: '2', type: 'todos', attributes: { title: 'B' } },
	];
	const ctx = makeCtx({
		params: { operation: 'getAll', returnAll: false, limit: 2, filters: {}, options: {} },
		httpResponses: [{ data: items }],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].method).toBe('GET');
	expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos');
	expect(ctx._calls[0].qs['page[size]']).toBe(2);
	expect(out).toHaveLength(2);
	expect(out[0].json).toMatchObject({ id: '1', title: 'A' });
});

test('getAll with returnAll=true calls stretyApiRequestAllItems (follows pagination)', async () => {
	// Two pages: first full (50 items), then short (1 item)
	const page1 = { data: Array.from({ length: 50 }, (_, i) => ({ id: String(i), type: 'todos', attributes: { title: `t${i}` } })), links: { next: 'https://2.strety.com/api/v1/todos?page[number]=2' } };
	const page2 = { data: [{ id: '50', type: 'todos', attributes: { title: 't50' } }], links: { next: null } };
	const ctx = makeCtx({
		params: { operation: 'getAll', returnAll: true, filters: {}, options: {} },
		httpResponses: [page1, page2],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(out).toHaveLength(51);
	// no page[size] limit set by getAll limit param
	expect(ctx._calls[0].qs).not.toHaveProperty('limit');
});

test('getAll applies filter params as filter[attribute] in qs', async () => {
	const ctx = makeCtx({
		params: {
			operation: 'getAll',
			returnAll: false,
			limit: 50,
			filters: { filterCompleted: false },
			options: {},
		},
		httpResponses: [{ data: [] }],
	});
	await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].qs['filter[completed]']).toBe(false);
});

test('getAll applies include from options collection as include query param', async () => {
	const ctx = makeCtx({
		params: {
			operation: 'getAll',
			returnAll: false,
			limit: 10,
			filters: {},
			options: { include: ['assignee', 'team'] },
		},
		httpResponses: [{ data: [] }],
	});
	await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].qs.include).toBe('assignee,team');
});

// ── get ────────────────────────────────────────────────────────────────────

test('get GETs /api/v1/todos/{id} and returns flattened resource', async () => {
	const responseData = { id: '7', type: 'todos', attributes: { title: 'My Todo' } };
	const ctx = makeCtx({
		params: { operation: 'get', todoId: '7', options: {} },
		httpResponses: [{ data: responseData }],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].method).toBe('GET');
	expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos/7');
	expect(out[0].json).toMatchObject({ id: '7', title: 'My Todo' });
});

test('get with include passes include as joined query param', async () => {
	const ctx = makeCtx({
		params: { operation: 'get', todoId: '7', options: { include: ['assignee'] } },
		httpResponses: [{ data: { id: '7', type: 'todos', attributes: {} } }],
	});
	await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].qs.include).toBe('assignee');
});

test('get throws when response has no data', async () => {
	const ctx = makeCtx({
		params: { operation: 'get', todoId: '7', options: {} },
		httpResponses: [{}],
	});
	await expect(executeGeneric.call(ctx, todoDescriptor, 0)).rejects.toThrow();
});

// ── update (ETag flow) ─────────────────────────────────────────────────────

test('update first GETs ETag (returnFullResponse) then PATCHes with If-Match header', async () => {
	const etagResponse = {
		headers: { etag: 'W/"abc123"' },
		body: { data: { id: '7', type: 'todos', attributes: { title: 'Old' } } },
	};
	const patchResponse = {
		data: { id: '7', type: 'todos', attributes: { title: 'New Title' } },
	};
	const ctx = makeCtx({
		params: {
			operation: 'update',
			todoId: '7',
			title: 'New Title',
			due_date: '',
			filters: {},
			options: {},
		},
		httpResponses: [etagResponse, patchResponse],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);

	// First call: GET with returnFullResponse to fetch ETag
	expect(ctx._calls[0].method).toBe('GET');
	expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos/7');
	expect(ctx._calls[0].returnFullResponse).toBe(true);

	// Second call: PATCH with If-Match header and JSON:API body
	expect(ctx._calls[1].method).toBe('PATCH');
	expect(ctx._calls[1].url).toBe('https://2.strety.com/api/v1/todos/7');
	expect(ctx._calls[1].headers['If-Match']).toBe('W/"abc123"');
	expect(ctx._calls[1].body).toEqual({
		data: { type: 'todos', id: '7', attributes: { title: 'New Title' } },
	});

	expect(out[0].json).toMatchObject({ id: '7', title: 'New Title' });
});

test('update with relationship field sends relationship in PATCH body', async () => {
	const etagResponse = { headers: { etag: '"etag-rel"' }, body: {} };
	const patchResponse = {
		data: {
			id: '10',
			type: 'todos',
			attributes: { title: 'Assigned' },
			relationships: { assignee: { data: { id: '5', type: 'people' } } },
		},
	};
	const ctx = makeCtx({
		params: {
			operation: 'update',
			todoId: '10',
			title: 'Assigned',
			assignee_id: '5',
			filters: {},
			options: {},
		},
		httpResponses: [etagResponse, patchResponse],
	});
	await executeGeneric.call(ctx, todoDescriptor, 0);
	const patchBody = ctx._calls[1].body;
	expect(patchBody.data.attributes).not.toHaveProperty('assignee_id');
	expect(patchBody.data.relationships).toEqual({
		assignee: { data: { type: 'people', id: '5' } },
	});
});

// ── delete ─────────────────────────────────────────────────────────────────

test('delete DELETEs /api/v1/todos/{id} and returns {success:true,id}', async () => {
	const ctx = makeCtx({
		params: { operation: 'delete', todoId: '9' },
		httpResponses: [undefined],
	});
	const out = await executeGeneric.call(ctx, todoDescriptor, 0);
	expect(ctx._calls[0].method).toBe('DELETE');
	expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/todos/9');
	expect(out[0].json).toEqual({ success: true, id: '9' });
});

// ── missing id errors ──────────────────────────────────────────────────────

test('get with missing todoId throws NodeOperationError', async () => {
	const ctx = makeCtx({
		params: { operation: 'get', options: {} },
		httpResponses: [{}],
	});
	await expect(executeGeneric.call(ctx, todoDescriptor, 0)).rejects.toThrow(/todoId/i);
});

test('update with missing todoId throws', async () => {
	const ctx = makeCtx({
		params: { operation: 'update', title: 'x' },
		httpResponses: [{}],
	});
	await expect(executeGeneric.call(ctx, todoDescriptor, 0)).rejects.toThrow(/todoId/i);
});

test('delete with missing todoId throws', async () => {
	const ctx = makeCtx({
		params: { operation: 'delete' },
		httpResponses: [{}],
	});
	await expect(executeGeneric.call(ctx, todoDescriptor, 0)).rejects.toThrow(/todoId/i);
});

// ── json field type ────────────────────────────────────────────────────────

test('json-type field: string value is parsed and merged into attributes', async () => {
	const d: ResourceDescriptor = {
		name: 'issue',
		displayName: 'Issue',
		jsonApiType: 'issues',
		path: 'issues',
		operations: ['create'],
		fields: [
			{
				name: 'title',
				attribute: 'title',
				displayName: 'Title',
				type: 'string',
				required: true,
			},
			{
				name: 'metadata',
				attribute: 'metadata',
				displayName: 'Metadata',
				type: 'json',
			},
		],
	};
	const ctx = makeCtx({
		params: { operation: 'create', title: 'Bug', metadata: '{"priority":"high"}' },
		httpResponses: [{ data: { id: '1', type: 'issues', attributes: { title: 'Bug' } } }],
	});
	await executeGeneric.call(ctx, d, 0);
	expect(ctx._calls[0].body.data.attributes).toEqual({
		title: 'Bug',
		metadata: { priority: 'high' },
	});
});

test('json-type field with attribute __attributes is spread into attributes (passthrough)', async () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['create'],
		fields: [
			{
				name: 'title',
				attribute: 'title',
				displayName: 'Title',
				type: 'string',
				required: true,
			},
			{
				name: 'fields',
				attribute: '__attributes',
				displayName: 'Fields (JSON)',
				type: 'json',
				default: '{}',
				onOperations: ['create', 'update'],
				description: 'Additional resource attributes as a JSON object',
			},
		],
	};
	const ctx = makeCtx({
		params: { operation: 'create', title: 'My Todo', fields: '{"priority":"high","due_date":"2026-01-01"}' },
		httpResponses: [{ data: { id: '1', type: 'todos', attributes: { title: 'My Todo' } } }],
	});
	await executeGeneric.call(ctx, d, 0);
	// passthrough fields must be spread into attributes, NOT nested under '__attributes'
	expect(ctx._calls[0].body.data.attributes).toEqual({
		title: 'My Todo',
		priority: 'high',
		due_date: '2026-01-01',
	});
	expect(ctx._calls[0].body.data.attributes).not.toHaveProperty('__attributes');
});

// ── custom idParam ─────────────────────────────────────────────────────────

test('custom idParam used for get/update/delete', async () => {
	const d: ResourceDescriptor = {
		name: 'goal',
		displayName: 'Goal',
		jsonApiType: 'goals',
		path: 'goals',
		idParam: 'goalId',
		operations: ['get', 'delete'],
		fields: [],
	};
	const ctx = makeCtx({
		params: { operation: 'get', goalId: '55', options: {} },
		httpResponses: [{ data: { id: '55', type: 'goals', attributes: {} } }],
	});
	const out = await executeGeneric.call(ctx, d, 0);
	expect(ctx._calls[0].url).toBe('https://2.strety.com/api/v1/goals/55');
	expect(out[0].json).toMatchObject({ id: '55' });
});

// ── exhaustive operation guard ─────────────────────────────────────────────

test('unknown operation throws', async () => {
	const ctx = makeCtx({
		params: { operation: 'unknownOp' },
		httpResponses: [],
	});
	await expect(executeGeneric.call(ctx, todoDescriptor, 0)).rejects.toThrow(/Unknown operation/i);
});
