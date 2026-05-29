// ST5 will add check-in and backlog operations via a special handler.
// That handler will delegate generic CRUD to executeGeneric and add custom ops.
import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'goal',
	displayName: 'Goal (Rock)',
	jsonApiType: 'goals',
	path: 'goals',
	operations: ['getAll', 'get', 'create', 'update', 'delete'],
	special: 'goals',
	fields: [
		{
			displayName: 'Title',
			name: 'title',
			attribute: 'title',
			type: 'string',
			default: '',
			required: true,
		},
		{
			displayName: 'Description',
			name: 'description',
			attribute: 'description',
			type: 'string',
			default: '',
		},
		{
			displayName: 'Owner',
			name: 'owner_id',
			attribute: 'owner_id',
			type: 'options',
			default: '',
			loadOptionsMethod: 'getPeople',
			description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			relationship: { name: 'owner', type: 'people' },
		},
		{
			displayName: 'Team',
			name: 'team_id',
			attribute: 'team_id',
			type: 'options',
			default: '',
			loadOptionsMethod: 'getTeams',
			description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			relationship: { name: 'team', type: 'teams' },
		},
		{
			displayName: 'Due Date',
			name: 'due_date',
			attribute: 'due_date',
			type: 'string',
			default: '',
		},
		{
			displayName: 'Status',
			name: 'status',
			attribute: 'status',
			type: 'string',
			default: '',
		},
		{
			displayName: 'Fields (JSON)',
			name: 'fields',
			attribute: '__attributes',
			type: 'json',
			default: '{}',
			onOperations: ['create', 'update'],
			description:
				'Additional resource attributes as a JSON object (Strety JSON:API attributes), merged into the request body',
		},
	],
	filters: [
		{
			displayName: 'Team ID',
			name: 'team_id',
			attribute: 'team_id',
			type: 'string',
			default: '',
		},
		{
			displayName: 'Owner ID',
			name: 'owner_id',
			attribute: 'owner_id',
			type: 'string',
			default: '',
		},
		{
			displayName: 'Status',
			name: 'status',
			attribute: 'status',
			type: 'string',
			default: '',
		},
	],
	includes: ['owner', 'team'],
};
