import { getPeople, getTeams } from './loadOptions';

/** Minimal ILoadOptionsFunctions context for Strety. */
function makeLoadCtx(responses: unknown[]) {
  const calls: any[] = [];
  const q = [...responses];
  const ctx: any = {
    getNode: () => ({ name: 'Strety', type: 'strety', parameters: {} }),
    getCredentials: async () => ({}),
    helpers: {
      httpRequestWithAuthentication: async (_c: string, o: any) => {
        calls.push(o);
        return q.shift() ?? { data: [] };
      },
    },
    _calls: calls,
  };
  return ctx;
}

// ─── getPeople ────────────────────────────────────────────────────────────────

test('getPeople maps and sorts by name', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: '2', type: 'people', attributes: { name: 'Bravo Person' } },
        { id: '1', type: 'people', attributes: { name: 'Alpha Person' } },
        { id: '3', type: 'people', attributes: { name: 'Charlie Person' } },
      ],
    },
  ]);
  const opts = await getPeople.call(ctx);
  expect(opts).toEqual([
    { name: 'Alpha Person', value: '1' },
    { name: 'Bravo Person', value: '2' },
    { name: 'Charlie Person', value: '3' },
  ]);
});

test('getPeople falls back to full_name when name is missing', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: '1', type: 'people', attributes: { full_name: 'Alpha Full' } },
      ],
    },
  ]);
  const opts = await getPeople.call(ctx);
  expect(opts[0].name).toBe('Alpha Full');
  expect(opts[0].value).toBe('1');
});

test('getPeople falls back to email when name and full_name are missing', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: '1', type: 'people', attributes: { email: 'user@example.com' } },
      ],
    },
  ]);
  const opts = await getPeople.call(ctx);
  expect(opts[0].name).toBe('user@example.com');
});

test('getPeople falls back to id when all name fields are missing', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: '99', type: 'people', attributes: {} },
      ],
    },
  ]);
  const opts = await getPeople.call(ctx);
  expect(opts[0].name).toBe('99');
  expect(opts[0].value).toBe('99');
});

test('getPeople filters items without id', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: '1', type: 'people', attributes: { name: 'Alpha' } },
        { type: 'people', attributes: { name: 'No ID' } },
        { id: '2', type: 'people', attributes: { name: 'Beta' } },
      ],
    },
  ]);
  const opts = await getPeople.call(ctx);
  expect(opts.length).toBe(2);
  expect(opts.map((o: any) => o.value)).toEqual(['1', '2']);
});

test('getPeople returns empty array when data is empty', async () => {
  const ctx = makeLoadCtx([{ data: [] }]);
  const opts = await getPeople.call(ctx);
  expect(opts).toEqual([]);
});

test('getPeople GETs from /people endpoint', async () => {
  const ctx = makeLoadCtx([{ data: [] }]);
  await getPeople.call(ctx);
  expect(ctx._calls[0].url).toMatch(/\/people/);
  expect(ctx._calls[0].method).toBe('GET');
});

// ─── getTeams ─────────────────────────────────────────────────────────────────

test('getTeams maps and sorts by name', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: 't2', type: 'teams', attributes: { name: 'Sales Team' } },
        { id: 't1', type: 'teams', attributes: { name: 'Ops Team' } },
      ],
    },
  ]);
  const opts = await getTeams.call(ctx);
  expect(opts).toEqual([
    { name: 'Ops Team', value: 't1' },
    { name: 'Sales Team', value: 't2' },
  ]);
});

test('getTeams falls back to id when name is missing', async () => {
  const ctx = makeLoadCtx([
    {
      data: [
        { id: '99', type: 'teams', attributes: {} },
      ],
    },
  ]);
  const opts = await getTeams.call(ctx);
  expect(opts[0].name).toBe('99');
});

test('getTeams GETs from /teams endpoint', async () => {
  const ctx = makeLoadCtx([{ data: [] }]);
  await getTeams.call(ctx);
  expect(ctx._calls[0].url).toMatch(/\/teams/);
  expect(ctx._calls[0].method).toBe('GET');
});
