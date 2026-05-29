import { IDataObject, IExecuteFunctions, INodeExecutionData, NodeOperationError } from 'n8n-workflow';
import { FieldDescriptor, OperationName, ResourceDescriptor } from '../registry/types';
import {
	stretyApiRequest,
	stretyApiRequestAllItems,
	stretyGetETag,
} from '../shared/transport';
import { buildFilterQs, buildJsonApiBody, flattenResource } from '../shared/jsonapi';

/** Returns [] when getAll finds zero records. */
export async function executeGeneric(
	this: IExecuteFunctions,
	d: ResourceDescriptor,
	index: number,
): Promise<INodeExecutionData[]> {
	const operation = this.getNodeParameter('operation', index) as OperationName | string;
	const idParamName = d.idParam ?? `${d.name}Id`;

	// Arrow functions capture `this` lexically.

	/** Read a required ID param; throw descriptively if missing. */
	const requireId = (): string => {
		const id = this.getNodeParameter(idParamName, index, '') as string;
		if (!id && id !== '0') {
			throw new NodeOperationError(
				this.getNode(),
				`"${idParamName}" is required for operation "${String(operation)}" on ${d.displayName}.`,
				{ itemIndex: index },
			);
		}
		return id;
	};

	/**
	 * Collect JSON:API attributes and relationships from d.fields for the current operation.
	 *
	 * - Fields with `relationship` set → placed into relationships[rel.name] = { data: { type, id } }
	 * - Fields with type 'json' → string parsed to object, then assigned under field.attribute
	 * - All other fields → placed into attributes[field.attribute]
	 *
	 * Empty strings on optional fields are skipped.
	 */
	const collectAttributesAndRelationships = (): {
		attributes: IDataObject;
		relationships: IDataObject;
	} => {
		const attributes: IDataObject = {};
		const relationships: IDataObject = {};

		for (const f of d.fields as FieldDescriptor[]) {
			const onOps = f.onOperations ?? (['create', 'update'] as OperationName[]);
			if (!onOps.includes(operation as OperationName)) continue;

			const v = this.getNodeParameter(f.name, index, undefined);
			if (v === undefined) continue;
			if (v === '' && !f.required) continue;

			if (f.relationship) {
				// Relationship field: value is an id → place into relationships
				relationships[f.relationship.name] = {
					data: { type: f.relationship.type, id: String(v) },
				};
			} else if (f.type === 'json') {
				// JSON field: parse string to object if needed
				const parsed =
					typeof v === 'string'
						? (JSON.parse(v) as IDataObject)
						: (v as IDataObject);
				if (f.attribute === '__attributes') {
					// Passthrough field: spread all keys into attributes directly
					Object.assign(attributes, parsed);
				} else {
					attributes[f.attribute] = parsed;
				}
			} else {
				attributes[f.attribute] = v as IDataObject[keyof IDataObject];
			}
		}

		return { attributes, relationships };
	};

	switch (operation) {
		case 'getAll': {
			const returnAll = this.getNodeParameter('returnAll', index, false) as boolean;
			const optionsParam = this.getNodeParameter('options', index, {}) as IDataObject;
			const filtersParam = this.getNodeParameter('filters', index, {}) as IDataObject;

			// Build filter qs from filters collection using FilterField.attribute mapping
			const filterMap: Record<string, unknown> = {};
			for (const key of Object.keys(filtersParam)) {
				const filterDesc = (d.filters ?? []).find((f) => f.name === key);
				const attrKey = filterDesc ? filterDesc.attribute : key;
				const val = filtersParam[key];
				if (val === '' || val === undefined || val === null) continue;
				filterMap[attrKey] = val;
			}
			const qs: IDataObject = buildFilterQs(filterMap);

			// Include from options collection
			const include = Array.isArray(optionsParam.include)
				? (optionsParam.include as string[])
				: undefined;
			if (include && include.length > 0) {
				qs.include = include.join(',');
			}

			let items: IDataObject[];
			if (returnAll) {
				const rawItems = await stretyApiRequestAllItems.call(this, d.path, qs);
				items = rawItems as IDataObject[];
			} else {
				const limit = this.getNodeParameter('limit', index, 50) as number;
				qs['page[size]'] = limit;
				const resp = (await stretyApiRequest.call(this, 'GET', d.path, qs)) as {
					data?: IDataObject[];
				};
				items = resp.data ?? [];
			}
			return this.helpers.returnJsonArray(items.map(flattenResource));
		}

		case 'get': {
			const id = requireId();
			const optionsParam = this.getNodeParameter('options', index, {}) as IDataObject;
			const qs: IDataObject = {};
			const include = Array.isArray(optionsParam.include)
				? (optionsParam.include as string[])
				: undefined;
			if (include && include.length > 0) {
				qs.include = include.join(',');
			}
			const resp = (await stretyApiRequest.call(this, 'GET', `${d.path}/${id}`, qs)) as {
				data?: IDataObject;
			};
			if (!resp.data) {
				throw new NodeOperationError(
					this.getNode(),
					`Strety returned no data for "${String(operation)}" on "${d.displayName}".`,
					{ itemIndex: index },
				);
			}
			return this.helpers.returnJsonArray([flattenResource(resp.data)]);
		}

		case 'create': {
			const { attributes, relationships } = collectAttributesAndRelationships();
			const body = buildJsonApiBody(
				d.jsonApiType,
				attributes,
				Object.keys(relationships).length > 0 ? relationships : undefined,
			);
			const resp = (await stretyApiRequest.call(this, 'POST', d.path, {}, body)) as {
				data?: IDataObject;
			};
			return this.helpers.returnJsonArray([flattenResource(resp.data)]);
		}

		case 'update': {
			const id = requireId();
			// ETag flow: GET the resource first to capture the ETag header
			const etag = await stretyGetETag.call(this, `${d.path}/${id}`);
			// Collect updated fields
			const { attributes, relationships } = collectAttributesAndRelationships();
			const body = buildJsonApiBody(
				d.jsonApiType,
				attributes,
				Object.keys(relationships).length > 0 ? relationships : undefined,
				id,
			);
			const resp = (await stretyApiRequest.call(
				this,
				'PATCH',
				`${d.path}/${id}`,
				{},
				body,
				{ headers: { 'If-Match': etag } },
			)) as { data?: IDataObject };
			return this.helpers.returnJsonArray([flattenResource(resp.data)]);
		}

		case 'delete': {
			const id = requireId();
			await stretyApiRequest.call(this, 'DELETE', `${d.path}/${id}`);
			return this.helpers.returnJsonArray([{ success: true, id }]);
		}

		default: {
			// Exhaustive never check
			const _exhaustive: string = operation as string;
			throw new Error(`Unknown operation: ${_exhaustive}`);
		}
	}
}
