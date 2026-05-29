import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'team',
	displayName: 'Team',
	jsonApiType: 'teams',
	path: 'teams',
	operations: ['getAll', 'get'],
	fields: [],
};
