import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'playbook',
	displayName: 'Playbook',
	jsonApiType: 'playbooks',
	path: 'playbooks',
	operations: ['getAll', 'get', 'create', 'update', 'delete'],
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
			displayName: 'Folder ID',
			name: 'folder_id',
			attribute: 'folder_id',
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
