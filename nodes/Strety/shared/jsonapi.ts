import type { IDataObject } from 'n8n-workflow';

/**
 * Flatten a JSON:API resource object into a plain key-value record.
 *
 * - Attributes are lifted directly (NO case conversion — Strety uses snake_case).
 * - id and type spread LAST so they always win over any attribute with the same name.
 * - relationships is kept as-is under the "relationships" key; omitted when absent.
 */
export function flattenResource(item: IDataObject | null | undefined): IDataObject {
  if (item == null) return {};
  const attrs = (item.attributes ?? {}) as Record<string, unknown>;
  return {
    ...attrs,
    id: item.id,
    type: item.type,
    ...(item.relationships ? { relationships: item.relationships } : {}),
  };
}

/**
 * Build a JSON:API request body for POST/PATCH.
 *
 * @param type          - JSON:API resource type (e.g. "todos").
 * @param attributes    - Resource attributes (snake_case).
 * @param relationships - Optional relationships object.
 * @param id            - Optional resource id (required for PATCH, omit for POST).
 */
export function buildJsonApiBody(
  type: string,
  attributes: IDataObject,
  relationships?: IDataObject,
  id?: string,
): IDataObject {
  return {
    data: {
      type,
      ...(id !== undefined ? { id } : {}),
      attributes,
      ...(relationships !== undefined ? { relationships } : {}),
    },
  };
}

/**
 * Convert a plain filter map to JSON:API bracket-notation query-string keys.
 *
 * { assignee_id: '5', completed: false }
 *   → { 'filter[assignee_id]': '5', 'filter[completed]': false }
 *
 * Skips keys whose value is `undefined` or `''` (empty string).
 * Returns {} when filters is empty or not provided.
 */
export function buildFilterQs(filters?: Record<string, unknown>): IDataObject {
  if (!filters || Object.keys(filters).length === 0) return {};
  const out: IDataObject = {};
  for (const [k, v] of Object.entries(filters)) {
    if (v === undefined || v === '') continue;
    out[`filter[${k}]`] = v as IDataObject[string];
  }
  return out;
}
