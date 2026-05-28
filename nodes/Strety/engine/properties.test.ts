import { INodeProperties } from 'n8n-workflow';
import { buildResourceProperties } from './properties';
import { ResourceDescriptor } from '../registry/types';

// typed helpers
function byName(name: string) {
	return (p: INodeProperties) => p.name === name;
}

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

// ── operation dropdown ─────────────────────────────────────────────────────

test('emits operation dropdown scoped to the resource', () => {
	const props = buildResourceProperties(todoDescriptor);
	const op = props.find(byName('operation'))!;
	expect(op).toBeDefined();
	expect(op.displayOptions!.show!.resource).toEqual(['todo']);
	expect(op.noDataExpression).toBe(true);
});

test('operation options are sorted alphabetically by name', () => {
	const props = buildResourceProperties(todoDescriptor);
	const op = props.find(byName('operation'))!;
	const names = (op.options as any[]).map((o: any) => o.name as string);
	expect(names).toEqual([...names].sort());
});

test('operation options include all five ops with correct display names', () => {
	const props = buildResourceProperties(todoDescriptor);
	const op = props.find(byName('operation'))!;
	const opts = op.options as any[];
	const values = opts.map((o: any) => o.value as string);
	expect(values).toContain('getAll');
	expect(values).toContain('get');
	expect(values).toContain('create');
	expect(values).toContain('update');
	expect(values).toContain('delete');
	expect(opts.find((o: any) => o.value === 'getAll').name).toBe('Get Many');
	expect(opts.find((o: any) => o.value === 'get').name).toBe('Get');
	expect(opts.find((o: any) => o.value === 'create').name).toBe('Create');
	expect(opts.find((o: any) => o.value === 'update').name).toBe('Update');
	expect(opts.find((o: any) => o.value === 'delete').name).toBe('Delete');
});

test('each operation option has action and description', () => {
	const props = buildResourceProperties(todoDescriptor);
	const op = props.find(byName('operation'))!;
	for (const opt of op.options as any[]) {
		expect(typeof opt.action).toBe('string');
		expect((opt.action as string).length).toBeGreaterThan(0);
		expect(typeof opt.description).toBe('string');
		expect((opt.description as string).length).toBeGreaterThan(0);
	}
});

test('default is getAll when present', () => {
	const props = buildResourceProperties(todoDescriptor);
	const op = props.find(byName('operation'))!;
	expect(op.default).toBe('getAll');
});

test('default is first op when getAll not present', () => {
	const d: ResourceDescriptor = {
		name: 'report',
		displayName: 'Report',
		jsonApiType: 'reports',
		path: 'reports',
		operations: ['get', 'delete'],
		fields: [],
	};
	const props = buildResourceProperties(d);
	const op = props.find(byName('operation'))!;
	expect(op.default).toBe('get');
});

// ── ID param ───────────────────────────────────────────────────────────────

test('id param emitted for get, update, delete but NOT getAll or create', () => {
	const props = buildResourceProperties(todoDescriptor);
	const idProp = props.find(byName('todoId'))!;
	expect(idProp).toBeDefined();
	expect(idProp.required).toBe(true);
	const shown = idProp.displayOptions!.show!.operation as string[];
	expect(shown).toContain('get');
	expect(shown).toContain('update');
	expect(shown).toContain('delete');
	expect(shown).not.toContain('getAll');
	expect(shown).not.toContain('create');
});

test('custom idParam name is used', () => {
	const d: ResourceDescriptor = {
		name: 'issue',
		displayName: 'Issue',
		jsonApiType: 'issues',
		path: 'issues',
		idParam: 'issueId',
		operations: ['get', 'delete'],
		fields: [],
	};
	const props = buildResourceProperties(d);
	expect(props.find(byName('issueId'))).toBeDefined();
});

test('no id param when only getAll/create', () => {
	const d: ResourceDescriptor = {
		name: 'flag',
		displayName: 'Flag',
		jsonApiType: 'flags',
		path: 'flags',
		operations: ['getAll', 'create'],
		fields: [],
	};
	const props = buildResourceProperties(d);
	expect(props.find(byName('flagId'))).toBeUndefined();
});

// ── field properties ───────────────────────────────────────────────────────

test('field onOperations defaults to [create, update]', () => {
	const props = buildResourceProperties(todoDescriptor);
	const title = props.find(byName('title'))!;
	expect(title.displayOptions!.show!.operation).toEqual(['create', 'update']);
});

test('explicit onOperations used', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['getAll', 'get'],
		fields: [
			{
				name: 'include_done',
				attribute: 'include_done',
				displayName: 'Include Done',
				type: 'boolean',
				onOperations: ['getAll', 'get'],
			},
		],
	};
	const props = buildResourceProperties(d);
	const f = props.find(byName('include_done'))!;
	expect(f.displayOptions!.show!.operation).toEqual(['getAll', 'get']);
});

test('required field has required:true', () => {
	const props = buildResourceProperties(todoDescriptor);
	const title = props.find(byName('title'))!;
	expect(title.required).toBe(true);
});

test('loadOptions field gets typeOptions.loadOptionsMethod', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['create'],
		fields: [
			{
				name: 'assignee_id',
				attribute: 'assignee_id',
				displayName: 'Assignee',
				type: 'options',
				loadOptionsMethod: 'getPeople',
				relationship: { name: 'assignee', type: 'people' },
			},
		],
	};
	const props = buildResourceProperties(d);
	const p = props.find(byName('assignee_id')) as any;
	expect(p).toBeDefined();
	expect(p.typeOptions.loadOptionsMethod).toBe('getPeople');
});

test('loadOptions field gets dynamic expression description', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['create'],
		fields: [
			{
				name: 'assignee_id',
				attribute: 'assignee_id',
				displayName: 'Assignee',
				type: 'options',
				loadOptionsMethod: 'getPeople',
			},
		],
	};
	const props = buildResourceProperties(d);
	const p = props.find(byName('assignee_id'))!;
	expect(p.description).toMatch(/expression/i);
});

test('options field without loadOptionsMethod gets inline options', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['create'],
		fields: [
			{
				name: 'priority',
				attribute: 'priority',
				displayName: 'Priority',
				type: 'options',
				options: [
					{ name: 'High', value: 'high' },
					{ name: 'Low', value: 'low' },
				],
			},
		],
	};
	const props = buildResourceProperties(d);
	const p = props.find(byName('priority'))!;
	expect((p.options as any[]).length).toBe(2);
});

// ── getAll extras ──────────────────────────────────────────────────────────

test('getAll adds returnAll (boolean, default false)', () => {
	const props = buildResourceProperties(todoDescriptor);
	const ra = props.find(byName('returnAll'))!;
	expect(ra).toBeDefined();
	expect(ra.type).toBe('boolean');
	expect(ra.default).toBe(false);
	expect(ra.displayOptions!.show!.operation).toEqual(['getAll']);
	expect(ra.description as string).toMatch(/Whether/i);
});

test('getAll adds limit (number, default 50, shown when returnAll=false)', () => {
	const props = buildResourceProperties(todoDescriptor);
	const lim = props.find(byName('limit'))!;
	expect(lim).toBeDefined();
	expect(lim.type).toBe('number');
	expect(lim.default).toBe(50);
	expect(lim.displayName).toBe('Limit');
	expect(lim.displayOptions!.show!.returnAll).toEqual([false]);
	expect(lim.description as string).toMatch(/Max number of results/i);
});

test('getAll adds filters collection from d.filters', () => {
	const props = buildResourceProperties(todoDescriptor);
	const filters = props.find(byName('filters'))!;
	expect(filters).toBeDefined();
	expect(filters.type).toBe('collection');
	const opts = filters.options as any[];
	expect(opts.some((o: any) => (o.displayName as string) === 'Completed')).toBe(true);
	expect(filters.displayOptions!.show!.operation).toEqual(
		expect.arrayContaining(['getAll']),
	);
});

test('filters collection shown only on getAll (no count op in Strety engine)', () => {
	const props = buildResourceProperties(todoDescriptor);
	const filters = props.find(byName('filters'))!;
	const shown = filters.displayOptions!.show!.operation as string[];
	expect(shown).toContain('getAll');
	expect(shown).not.toContain('count');
});

test('no filters collection when d.filters is empty/absent', () => {
	const d: ResourceDescriptor = {
		name: 'meeting',
		displayName: 'Meeting',
		jsonApiType: 'meetings',
		path: 'meetings',
		operations: ['getAll', 'get'],
		fields: [],
	};
	const props = buildResourceProperties(d);
	expect(props.find(byName('filters'))).toBeUndefined();
});

// ── options collection (include) ───────────────────────────────────────────

test('options collection on getAll/get contains include multiOptions when d.includes provided', () => {
	const props = buildResourceProperties(todoDescriptor);
	const options = props.find(byName('options'))!;
	expect(options).toBeDefined();
	const opts = options.options as any[];
	const includeOpt = opts.find((o: any) => o.name === 'include');
	expect(includeOpt).toBeDefined();
	expect(includeOpt.type).toBe('multiOptions');
});

test('options collection shown for getAll and get', () => {
	const props = buildResourceProperties(todoDescriptor);
	const options = props.find(byName('options'))!;
	const shown = options.displayOptions!.show!.operation as string[];
	expect(shown).toContain('getAll');
	expect(shown).toContain('get');
});

test('include options are alpha-sorted with Title-Case names', () => {
	const props = buildResourceProperties(todoDescriptor);
	const options = props.find(byName('options'))!;
	const opts = options.options as any[];
	const includeOpt = opts.find((o: any) => o.name === 'include');
	const includeValues = (includeOpt.options as any[]).map((o: any) => o.value as string);
	// alpha sorted: assignee, team
	expect(includeValues).toEqual(['assignee', 'team']);
	// Title-Case display names
	const includeNames = (includeOpt.options as any[]).map((o: any) => o.name as string);
	expect(includeNames).toEqual(['Assignee', 'Team']);
});

test('no options collection when only create/update/delete ops', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['create', 'update', 'delete'],
		fields: [],
	};
	const props = buildResourceProperties(d);
	expect(props.find(byName('options'))).toBeUndefined();
});

test('options collection without includes has no include sub-option', () => {
	const d: ResourceDescriptor = {
		name: 'issue',
		displayName: 'Issue',
		jsonApiType: 'issues',
		path: 'issues',
		operations: ['getAll', 'get'],
		fields: [],
	};
	const props = buildResourceProperties(d);
	const options = props.find(byName('options'))!;
	expect(options).toBeDefined();
	const opts = options.options as any[];
	expect(opts.find((o: any) => o.name === 'include')).toBeUndefined();
});

// ── extraOperationOptions merge ────────────────────────────────────────────

test('extraOperationOptions are merged into the operation dropdown options', () => {
	const extra = [
		{
			name: 'Complete',
			value: 'complete',
			action: 'Complete a todo',
			description: 'Mark a todo as completed',
		},
	];
	const props = buildResourceProperties(todoDescriptor, extra);
	const op = props.find(byName('operation'))!;
	const values = (op.options as any[]).map((o: any) => o.value as string);
	expect(values).toContain('getAll');
	expect(values).toContain('complete');
});

test('extraOperationOptions are alpha-sorted with built-in ops', () => {
	const extra = [
		{ name: 'Zzz Action', value: 'zzz', action: 'Zzz', description: 'z' },
		{ name: 'Aaa Action', value: 'aaa', action: 'Aaa', description: 'a' },
	];
	const props = buildResourceProperties(todoDescriptor, extra);
	const op = props.find(byName('operation'))!;
	const names = (op.options as any[]).map((o: any) => o.name as string);
	expect(names).toEqual([...names].sort());
	expect(names.indexOf('Aaa Action')).toBeLessThan(names.indexOf('Get Many'));
	expect(names.indexOf('Zzz Action')).toBeGreaterThan(names.indexOf('Update'));
});

// ── empty operations guard ─────────────────────────────────────────────────

test('throws when operations array is empty', () => {
	expect(() =>
		buildResourceProperties({
			name: 'x',
			displayName: 'X',
			jsonApiType: 'xs',
			path: 'xs',
			operations: [],
			fields: [],
		}),
	).toThrow(/no operations/i);
});
