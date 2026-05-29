import { Strety } from './Strety.node';

// ─── Static description checks ───────────────────────────────────────────────

test('node is usableAsTool with correct name', () => {
  const n = new Strety();
  expect(n.description.usableAsTool).toBe(true);
  expect(n.description.name).toBe('strety');
});

test('credential is stretyOAuth2Api and required', () => {
  const n = new Strety();
  const cred = n.description.credentials?.[0];
  expect(cred?.name).toBe('stretyOAuth2Api');
  expect(cred?.required).toBe(true);
});

test('resource options include todo, goal, metric, and issue', () => {
  const n = new Strety();
  const resourceProp = n.description.properties.find((p) => p.name === 'resource')!;
  const vals = (resourceProp.options as Array<{ value: string }>).map((o) => o.value);
  expect(vals).toContain('todo');
  expect(vals).toContain('goal');
  expect(vals).toContain('metric');
  expect(vals).toContain('issue');
});

test('default resource is todo', () => {
  const n = new Strety();
  const resourceProp = n.description.properties.find((p) => p.name === 'resource')!;
  expect(resourceProp.default).toBe('todo');
});

test('node description is LLM-grade (mentions goals, metrics, EOS)', () => {
  const n = new Strety();
  const desc = n.description.description;
  expect(desc).toMatch(/goals/i);
  expect(desc).toMatch(/metrics/i);
  expect(desc).toMatch(/EOS/i);
});

// ─── Goal operation dropdown ──────────────────────────────────────────────────

test('goal operation dropdown includes getAll (generic) and custom ops (backlog, listCheckIns)', () => {
  const n = new Strety();
  const opProp = n.description.properties.find(
    (p) =>
      p.name === 'operation' &&
      (p.displayOptions?.show as any)?.resource?.includes('goal'),
  )!;
  expect(opProp).toBeDefined();
  const values = (opProp.options as Array<{ value: string }>).map((o) => o.value);
  expect(values).toContain('getAll');
  expect(values).toContain('get');
  expect(values).toContain('create');
  expect(values).toContain('update');
  expect(values).toContain('delete');
  expect(values).toContain('backlog');
  expect(values).toContain('unbacklog');
  expect(values).toContain('listCheckIns');
  expect(values).toContain('getCheckIn');
  expect(values).toContain('createCheckIn');
  expect(values).toContain('updateCheckIn');
  expect(values).toContain('deleteCheckIn');
});

test('metric operation dropdown includes getAll and custom check-in ops', () => {
  const n = new Strety();
  const opProp = n.description.properties.find(
    (p) =>
      p.name === 'operation' &&
      (p.displayOptions?.show as any)?.resource?.includes('metric'),
  )!;
  expect(opProp).toBeDefined();
  const values = (opProp.options as Array<{ value: string }>).map((o) => o.value);
  expect(values).toContain('getAll');
  expect(values).toContain('listCheckIns');
  expect(values).toContain('createCheckIn');
  expect(values).toContain('updateCheckIn');
  expect(values).toContain('deleteCheckIn');
});

test('operation options include getAll for todo resource', () => {
  const n = new Strety();
  const opProp = n.description.properties.find(
    (p) =>
      p.name === 'operation' &&
      (p.displayOptions?.show as any)?.resource?.includes('todo'),
  )!;
  expect(opProp).toBeDefined();
  const values = (opProp.options as Array<{ value: string }>).map((o) => o.value);
  expect(values).toContain('getAll');
});

// ─── methods.loadOptions ──────────────────────────────────────────────────────

test('node has loadOptions methods getPeople and getTeams', () => {
  const n = new Strety();
  expect(typeof n.methods?.loadOptions?.getPeople).toBe('function');
  expect(typeof n.methods?.loadOptions?.getTeams).toBe('function');
});

// ─── Execute: found:0 empty result ───────────────────────────────────────────

test('execute emits found:0 sentinel when dispatch returns empty array', async () => {
  const node = new Strety();
  const ctx: any = {
    getInputData: () => [{ json: {} }],
    getNode: () => ({ name: 'Strety', type: 'strety', parameters: {} }),
    getMode: () => 'manual',
    isToolExecution: () => false,
    continueOnFail: () => false,
    getNodeParameter: (n: string, _i: number, d?: unknown) => {
      if (n === 'resource') return 'todo';
      if (n === 'operation') return 'getAll';
      return d;
    },
    helpers: {
      httpRequestWithAuthentication: async () => ({ data: [] }),
      returnJsonArray: (x: any) =>
        (Array.isArray(x) ? x : [x]).map((j: any) => ({ json: j })),
    },
  };
  const out = await node.execute.call(ctx);
  expect(out[0][0].json.found).toBe(0);
  expect(out[0][0].json.resource).toBe('todo');
  expect(out[0][0].json.operation).toBe('getAll');
});

// ─── Execute: continueOnFail ──────────────────────────────────────────────────

test('execute returns error json when continueOnFail is true', async () => {
  const node = new Strety();
  const ctx: any = {
    getInputData: () => [{ json: {} }],
    getNode: () => ({ name: 'Strety', type: 'strety', parameters: {} }),
    getMode: () => 'manual',
    isToolExecution: () => false,
    continueOnFail: () => true,
    getNodeParameter: (n: string, _i: number, d?: unknown) => {
      if (n === 'resource') return 'unknownRes';
      if (n === 'operation') return 'getAll';
      return d;
    },
    helpers: {
      httpRequestWithAuthentication: async () => [],
      returnJsonArray: (x: any) =>
        (Array.isArray(x) ? x : [x]).map((j: any) => ({ json: j })),
    },
  };
  const out = await node.execute.call(ctx);
  expect(out[0][0].json.error).toBeDefined();
});

// ─── Execute passthrough (legacy) ────────────────────────────────────────────

test('execute passthrough returns result from dispatch', async () => {
  const node = new Strety();
  const inputItem = { json: { id: '42', title: 'Write quarterly rocks' } };
  const ctx: any = {
    getInputData: () => [inputItem],
    getNode: () => ({ name: 'Strety', type: 'strety', parameters: {} }),
    getMode: () => 'manual',
    isToolExecution: () => false,
    continueOnFail: () => false,
    getNodeParameter: (n: string, _i: number, d?: unknown) => {
      if (n === 'resource') return 'todo';
      if (n === 'operation') return 'getAll';
      if (n === 'returnAll') return false;
      if (n === 'limit') return 50;
      if (n === 'filters') return {};
      if (n === 'options') return {};
      return d;
    },
    helpers: {
      httpRequestWithAuthentication: async () => ({
        data: [{ id: '42', type: 'todos', attributes: { title: 'Write quarterly rocks' } }],
      }),
      returnJsonArray: (x: any) =>
        (Array.isArray(x) ? x : [x]).map((j: any) => ({ json: j })),
    },
  };
  const out = await node.execute.call(ctx);
  expect(out[0][0].json.id).toBe('42');
  expect(out[0][0].json.title).toBe('Write quarterly rocks');
});
