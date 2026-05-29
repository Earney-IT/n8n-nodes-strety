import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'project',
	displayName: 'Project',
	jsonApiType: 'projects',
	path: 'projects',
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
};
