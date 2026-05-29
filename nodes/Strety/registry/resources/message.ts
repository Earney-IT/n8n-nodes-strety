import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'message',
	displayName: 'Message',
	jsonApiType: 'messages',
	path: 'messages',
	operations: ['getAll', 'get', 'create', 'update', 'delete'],
	fields: [
		{
			displayName: 'Title',
			name: 'title',
			attribute: 'title',
			type: 'string',
			default: '',
		},
		{
			displayName: 'Body',
			name: 'body',
			attribute: 'body',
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
};
