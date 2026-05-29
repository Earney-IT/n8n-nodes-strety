import { ResourceDescriptor } from '../types';

export const descriptor: ResourceDescriptor = {
	name: 'playbookFolder',
	displayName: 'Playbook Folder',
	jsonApiType: 'playbook_folders',
	path: 'playbooks/folders',
	idParam: 'playbookFolderId',
	operations: ['getAll', 'get', 'create', 'update', 'delete'],
	fields: [
		{
			displayName: 'Name',
			name: 'name',
			attribute: 'name',
			type: 'string',
			default: '',
			required: true,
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
