/**
 * Compile-guard tests for registry/types.ts.
 * These tests verify that the TypeScript types are correct and usable.
 */
import {
	FieldDescriptor,
	FilterField,
	OperationName,
	ResourceDescriptor,
} from './types';

// ── OperationName ──────────────────────────────────────────────────────────

test('OperationName covers expected values', () => {
	const ops: OperationName[] = ['getAll', 'get', 'create', 'update', 'delete'];
	expect(ops).toHaveLength(5);
});

// ── FieldDescriptor ────────────────────────────────────────────────────────

test('FieldDescriptor: minimal shape compiles', () => {
	const f: FieldDescriptor = {
		name: 'title',
		attribute: 'title',
		displayName: 'Title',
		type: 'string',
	};
	expect(f.name).toBe('title');
	expect(f.attribute).toBe('title');
});

test('FieldDescriptor: relationship field compiles', () => {
	const f: FieldDescriptor = {
		name: 'assignee_id',
		attribute: 'assignee_id',
		displayName: 'Assignee',
		type: 'options',
		loadOptionsMethod: 'getPeople',
		relationship: { name: 'assignee', type: 'people' },
	};
	expect(f.relationship?.name).toBe('assignee');
	expect(f.relationship?.type).toBe('people');
});

test('FieldDescriptor: all optional fields compile', () => {
	const f: FieldDescriptor = {
		name: 'due_date',
		attribute: 'due_date',
		displayName: 'Due Date',
		type: 'dateTime',
		required: false,
		default: '',
		description: 'When this todo is due',
		onOperations: ['create', 'update'],
	};
	expect(f.onOperations).toEqual(['create', 'update']);
});

test('FieldDescriptor: options type with inline options compiles', () => {
	const f: FieldDescriptor = {
		name: 'priority',
		attribute: 'priority',
		displayName: 'Priority',
		type: 'options',
		options: [
			{ name: 'High', value: 'high' },
			{ name: 'Low', value: 'low' },
		],
	};
	expect(f.options).toHaveLength(2);
});

// ── FilterField ────────────────────────────────────────────────────────────

test('FilterField: minimal shape compiles', () => {
	const ff: FilterField = {
		name: 'filterCompleted',
		attribute: 'completed',
		displayName: 'Completed',
		type: 'boolean',
	};
	expect(ff.attribute).toBe('completed');
});

test('FilterField: full shape compiles', () => {
	const ff: FilterField = {
		name: 'filterAssigneeId',
		attribute: 'assignee_id',
		displayName: 'Assignee',
		type: 'options',
		loadOptionsMethod: 'getPeople',
		default: '',
		placeholder: 'Select a person…',
		description: 'Filter by assignee',
	};
	expect(ff.placeholder).toBe('Select a person…');
});

// ── ResourceDescriptor ────────────────────────────────────────────────────

test('ResourceDescriptor: minimal shape compiles', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		operations: ['getAll', 'get', 'create', 'update', 'delete'],
		fields: [],
	};
	expect(d.jsonApiType).toBe('todos');
	expect(d.path).toBe('todos');
});

test('ResourceDescriptor: full shape with filters, includes, and special compiles', () => {
	const d: ResourceDescriptor = {
		name: 'todo',
		displayName: 'Todo',
		jsonApiType: 'todos',
		path: 'todos',
		idParam: 'todoId',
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
		],
		includes: ['assignee', 'team'],
		special: 'todo-complete',
	};
	expect(d.idParam).toBe('todoId');
	expect(d.fields).toHaveLength(2);
	expect(d.filters).toHaveLength(1);
	expect(d.includes).toEqual(['assignee', 'team']);
	expect(d.special).toBe('todo-complete');
});

test('ResourceDescriptor: default idParam convention is name + Id', () => {
	// This is just a documentation test — the types.ts file doesn't enforce idParam,
	// the engine does. Verify we can read idParam as undefined.
	const d: ResourceDescriptor = {
		name: 'issue',
		displayName: 'Issue',
		jsonApiType: 'issues',
		path: 'issues',
		operations: ['getAll'],
		fields: [],
	};
	expect(d.idParam).toBeUndefined();
	// Consumers compute: d.idParam ?? `${d.name}Id` === 'issueId'
	const computed = d.idParam ?? `${d.name}Id`;
	expect(computed).toBe('issueId');
});
