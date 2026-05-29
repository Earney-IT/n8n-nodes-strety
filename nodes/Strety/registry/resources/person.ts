import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'person',
	displayName: 'Person',
	jsonApiType: 'people',
	path: 'people',
	operations: ['getAll'],
	fields: [],
	filters: [
		{
			displayName: 'Email',
			name: 'email',
			attribute: 'email',
			type: 'string',
			placeholder: 'name@email.com',
			default: '',
		},
		{
			displayName: 'Name',
			name: 'name',
			attribute: 'name',
			type: 'string',
			default: '',
		},
	],
};
