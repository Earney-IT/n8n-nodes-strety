import { IDataObject, ILoadOptionsFunctions, INodePropertyOptions } from 'n8n-workflow';
import { stretyApiRequest } from '../shared/transport';
import { buildFilterQs, flattenResource } from '../shared/jsonapi';

/**
 * Load people from the Strety API for use in owner dropdowns.
 * Reads /people, flattens each resource, maps to { name, value } options.
 * Falls back to full_name, then email, then id when name attribute is absent.
 * Sorted alphabetically by display name.
 */
export async function getPeople(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
  const resp = (await stretyApiRequest.call(
    this,
    'GET',
    'people',
    buildFilterQs({}),
  )) as { data?: IDataObject[] };

  const items: IDataObject[] = resp.data ?? [];
  const opts = items
    .map((raw) => flattenResource(raw))
    .filter((item) => item.id !== undefined && item.id !== null)
    .map((item) => {
      const displayName =
        (item.name as string | undefined) ??
        (item.full_name as string | undefined) ??
        (item.email as string | undefined) ??
        String(item.id);
      return { name: displayName, value: String(item.id) };
    });

  opts.sort((a, b) => a.name.localeCompare(b.name));
  return opts;
}

/**
 * Load teams from the Strety API for use in team dropdowns.
 * Reads /teams, flattens each resource, maps to { name, value } options.
 * Falls back to id when name attribute is absent.
 * Sorted alphabetically by display name.
 */
export async function getTeams(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
  const resp = (await stretyApiRequest.call(
    this,
    'GET',
    'teams',
    buildFilterQs({}),
  )) as { data?: IDataObject[] };

  const items: IDataObject[] = resp.data ?? [];
  const opts = items
    .map((raw) => flattenResource(raw))
    .filter((item) => item.id !== undefined && item.id !== null)
    .map((item) => {
      const displayName =
        (item.name as string | undefined) ?? String(item.id);
      return { name: displayName, value: String(item.id) };
    });

  opts.sort((a, b) => a.name.localeCompare(b.name));
  return opts;
}
