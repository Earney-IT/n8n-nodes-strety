import { registry, enabledResources } from './index';
import { FieldDescriptor, FilterField } from './types';

// ── registry completeness ────────────────────────────────────────────────────

const EXPECTED_NAMES = [
	'todo',
	'goal',
	'headline',
	'issue',
	'meeting',
	'message',
	'metric',
	'person',
	'playbook',
	'playbookFolder',
	'project',
	'team',
] as const;

test('registry has exactly 12 descriptors', () => {
	expect(registry).toHaveLength(12);
});

test('registry contains all expected resource names', () => {
	const names = registry.map((d) => d.name);
	for (const expected of EXPECTED_NAMES) {
		expect(names).toContain(expected);
	}
});

test('registry names are unique', () => {
	const names = registry.map((d) => d.name);
	const unique = new Set(names);
	expect(unique.size).toBe(names.length);
});

test('enabledResources is the same array as registry', () => {
	expect(enabledResources).toBe(registry);
});

// ── per-descriptor shape invariants ─────────────────────────────────────────

test('every descriptor has a non-empty operations array', () => {
	for (const d of registry) {
		expect(d.operations.length).toBeGreaterThan(0);
	}
});

test('every descriptor has a non-empty jsonApiType string', () => {
	for (const d of registry) {
		expect(typeof d.jsonApiType).toBe('string');
		expect(d.jsonApiType.length).toBeGreaterThan(0);
	}
});

test('every descriptor has a non-empty path string', () => {
	for (const d of registry) {
		expect(typeof d.path).toBe('string');
		expect(d.path.length).toBeGreaterThan(0);
	}
});

test('every field has name, attribute, displayName, and type', () => {
	for (const d of registry) {
		for (const f of d.fields as FieldDescriptor[]) {
			expect(typeof f.name).toBe('string');
			expect(f.name.length).toBeGreaterThan(0);
			expect(typeof f.attribute).toBe('string');
			expect(f.attribute.length).toBeGreaterThan(0);
			expect(typeof f.displayName).toBe('string');
			expect(f.displayName.length).toBeGreaterThan(0);
			expect(['string', 'number', 'boolean', 'dateTime', 'options', 'json']).toContain(f.type);
		}
	}
});

test('every filter has name, attribute, displayName, and type', () => {
	for (const d of registry) {
		for (const f of (d.filters ?? []) as FilterField[]) {
			expect(typeof f.name).toBe('string');
			expect(f.name.length).toBeGreaterThan(0);
			expect(typeof f.attribute).toBe('string');
			expect(f.attribute.length).toBeGreaterThan(0);
			expect(typeof f.displayName).toBe('string');
			expect(f.displayName.length).toBeGreaterThan(0);
			expect(['string', 'number', 'boolean', 'dateTime', 'options']).toContain(f.type);
		}
	}
});

test('relationship fields have relationship.name and relationship.type', () => {
	for (const d of registry) {
		for (const f of d.fields as FieldDescriptor[]) {
			if (f.relationship) {
				expect(typeof f.relationship.name).toBe('string');
				expect(f.relationship.name.length).toBeGreaterThan(0);
				expect(typeof f.relationship.type).toBe('string');
				expect(f.relationship.type.length).toBeGreaterThan(0);
			}
		}
	}
});

// ── spot-checks: read-only resources ────────────────────────────────────────

const READ_ONLY = ['meeting', 'person', 'project', 'team'];

test('meeting, person, project, team have no create/update/delete operations', () => {
	for (const name of READ_ONLY) {
		const d = registry.find((r) => r.name === name)!;
		expect(d).toBeDefined();
		expect(d.operations).not.toContain('create');
		expect(d.operations).not.toContain('update');
		expect(d.operations).not.toContain('delete');
	}
});

test('meeting, project, team have getAll operation', () => {
	for (const name of ['meeting', 'project', 'team']) {
		const d = registry.find((r) => r.name === name)!;
		expect(d.operations).toContain('getAll');
	}
});

test('person has only getAll operation', () => {
	const d = registry.find((r) => r.name === 'person')!;
	expect(d.operations).toHaveLength(1);
	expect(d.operations).toContain('getAll');
});

// ── spot-checks: todo ────────────────────────────────────────────────────────

test('todo has all 5 CRUD operations', () => {
	const d = registry.find((r) => r.name === 'todo')!;
	expect(d.operations).toContain('getAll');
	expect(d.operations).toContain('get');
	expect(d.operations).toContain('create');
	expect(d.operations).toContain('update');
	expect(d.operations).toContain('delete');
});

test('todo has assignee_id relationship field pointing to people', () => {
	const d = registry.find((r) => r.name === 'todo')!;
	const f = d.fields.find((x) => x.name === 'assignee_id') as FieldDescriptor | undefined;
	expect(f).toBeDefined();
	expect(f!.relationship).toBeDefined();
	expect(f!.relationship!.name).toBe('assignee');
	expect(f!.relationship!.type).toBe('people');
});

test('todo has completed_at field', () => {
	const d = registry.find((r) => r.name === 'todo')!;
	const f = d.fields.find((x) => x.name === 'completed_at');
	expect(f).toBeDefined();
});

// ── spot-checks: goal ────────────────────────────────────────────────────────

test('goal.special === "goals"', () => {
	const d = registry.find((r) => r.name === 'goal')!;
	expect(d.special).toBe('goals');
});

test('goal has owner_id and team_id relationship fields', () => {
	const d = registry.find((r) => r.name === 'goal')!;
	const owner = d.fields.find((x) => x.name === 'owner_id') as FieldDescriptor | undefined;
	const team = d.fields.find((x) => x.name === 'team_id') as FieldDescriptor | undefined;
	expect(owner).toBeDefined();
	expect(owner!.relationship).toBeDefined();
	expect(owner!.relationship!.name).toBe('owner');
	expect(team).toBeDefined();
	expect(team!.relationship).toBeDefined();
	expect(team!.relationship!.name).toBe('team');
});

// ── spot-checks: metric ──────────────────────────────────────────────────────

test('metric.special === "metrics"', () => {
	const d = registry.find((r) => r.name === 'metric')!;
	expect(d.special).toBe('metrics');
});

// ── spot-checks: playbookFolder ───────────────────────────────────────────────

test('playbookFolder path is "playbooks/folders"', () => {
	const d = registry.find((r) => r.name === 'playbookFolder')!;
	expect(d.path).toBe('playbooks/folders');
});

test('playbookFolder idParam is "playbookFolderId"', () => {
	const d = registry.find((r) => r.name === 'playbookFolder')!;
	expect(d.idParam).toBe('playbookFolderId');
});

// ── json passthrough field on all create/update resources ────────────────────

const WRITE_RESOURCES = ['todo', 'goal', 'headline', 'issue', 'message', 'metric', 'playbook', 'playbookFolder'];

test('every create/update resource has a "fields" json passthrough field', () => {
	for (const name of WRITE_RESOURCES) {
		const d = registry.find((r) => r.name === name)!;
		expect(d).toBeDefined();
		const f = d.fields.find((x) => x.type === 'json' && x.attribute === '__attributes');
		expect(f).toBeDefined();
		expect(f!.name).toBe('fields');
		expect(f!.onOperations).toContain('create');
		expect(f!.onOperations).toContain('update');
	}
});

// ── valid OperationName values ────────────────────────────────────────────────

test('every operation in every descriptor is a recognised OperationName', () => {
	const valid = ['getAll', 'get', 'create', 'update', 'delete'];
	for (const d of registry) {
		for (const op of d.operations) {
			expect(valid).toContain(op);
		}
	}
});
