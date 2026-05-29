import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'meeting',
	displayName: 'Meeting',
	jsonApiType: 'meetings',
	path: 'meetings',
	operations: ['getAll', 'get'],
	fields: [],
	filters: [
		{
			displayName: 'Team ID',
			name: 'team_id',
			attribute: 'team_id',
			type: 'string',
			default: '',
		},
	],
	includes: ['team'],
};
