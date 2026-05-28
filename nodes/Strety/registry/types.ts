import { INodePropertyOptions } from 'n8n-workflow';

export type OperationName = 'getAll' | 'get' | 'create' | 'update' | 'delete';

export interface FieldDescriptor {
	/** n8n param name (snake_case to mirror Strety API attributes). */
	name: string;
	/** JSON:API attribute name (snake_case, e.g. 'due_date'). Ignored when `relationship` is set. */
	attribute: string;
	displayName: string;
	type: 'string' | 'number' | 'boolean' | 'dateTime' | 'options' | 'json';
	required?: boolean;
	default?: unknown;
	description?: string;
	loadOptionsMethod?: string;
	options?: INodePropertyOptions[];
	/** Operations this field appears on. Default: ['create', 'update']. */
	onOperations?: OperationName[];
	/**
	 * When set, the field value is placed into JSON:API relationships instead of attributes.
	 * The value is treated as the resource id.
	 *   relationships[relationship.name] = { data: { type: relationship.type, id: String(value) } }
	 */
	relationship?: { name: string; type: string };
}

export interface FilterField {
	/** n8n param name. */
	name: string;
	/** JSON:API filter attribute key (used in `filter[attribute]=value`). */
	attribute: string;
	displayName: string;
	type: 'string' | 'number' | 'boolean' | 'dateTime' | 'options';
	loadOptionsMethod?: string;
	options?: INodePropertyOptions[];
	default?: unknown;
	placeholder?: string;
	description?: string;
}

export interface ResourceDescriptor {
	/** Resource selector value, e.g. 'todo'. */
	name: string;
	/** Human-readable display name, e.g. 'Todo'. */
	displayName: string;
	/** JSON:API type string, e.g. 'todos'. */
	jsonApiType: string;
	/** REST path segment, e.g. 'todos'. */
	path: string;
	/** ID param name. Default: `${name}Id`. */
	idParam?: string;
	operations: OperationName[];
	fields: FieldDescriptor[];
	filters?: FilterField[];
	/** Related resource names that can be side-loaded via `include`. */
	includes?: string[];
	/**
	 * Optional marker for nested/custom handlers that `executeGeneric` does not cover
	 * (e.g. 'goals-checkins', 'metrics-checkins', 'todo-complete').
	 */
	special?: string;
}
