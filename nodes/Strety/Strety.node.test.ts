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

test('resource options include todo', () => {
  const n = new Strety();
  const resourceProp = n.description.properties.find((p) => p.name === 'resource')!;
  const vals = (resourceProp.options as Array<{ value: string }>).map((o) => o.value);
  expect(vals).toContain('todo');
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

// ─── Execute passthrough ──────────────────────────────────────────────────────

test('execute passthrough returns input items unchanged', async () => {
  const node = new Strety();
  const inputItem = { json: { id: '42', title: 'Write quarterly rocks' } };
  const ctx: any = {
    getInputData: () => [inputItem],
    getNode: () => ({ name: 'Strety', type: 'strety', parameters: {} }),
    getMode: () => 'manual',
    isToolExecution: () => false,
    continueOnFail: () => false,
    getNodeParameter: (_n: string, _i: number, d?: unknown) => d,
    getCredentials: async () => ({}),
    helpers: {
      httpRequestWithAuthentication: async () => [],
      returnJsonArray: (x: any) =>
        (Array.isArray(x) ? x : [x]).map((j: any) => ({ json: j })),
    },
  };
  const out = await node.execute.call(ctx);
  expect(out[0][0].json.id).toBe('42');
  expect(out[0][0].json.title).toBe('Write quarterly rocks');
});
