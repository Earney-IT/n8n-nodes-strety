import type { IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription } from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

export class Strety implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Strety',
		name: 'strety',
		icon: 'file:strety.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Work with Strety EOS: goals, to-dos, issues, metrics, headlines, meetings',
		defaults: {
			name: 'Strety',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'stretyOAuth2Api',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Todo',
						value: 'todo',
					},
				],
				default: 'todo',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['todo'],
					},
				},
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many todos',
					},
				],
				default: 'getAll',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				// TODO wire dispatch to resource/operation handlers
				out.push(items[i]);
			} catch (err) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (err as Error).message }, pairedItem: i });
				} else {
					const e = err as { context?: { itemIndex?: number } };
					if (e.context) e.context.itemIndex = i;
					throw new NodeOperationError(this.getNode(), err as Error, { itemIndex: i });
				}
			}
		}

		return [out];
	}
}
