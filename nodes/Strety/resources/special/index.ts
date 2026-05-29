/**
 * Special handler registry.
 *
 * Each entry maps the `special` key from a ResourceDescriptor to its handler
 * module, which provides:
 *   - customOperationOptions  extra op dropdown entries (merged by properties.ts)
 *   - customProperties        n8n properties for those custom ops
 *   - execute                 dispatch function (handles custom ops; delegates generic ones)
 */

import {
  IExecuteFunctions,
  INodeExecutionData,
  INodeProperties,
  INodePropertyOptions,
} from 'n8n-workflow';

import * as goalHandler from './goal';
import * as metricHandler from './metric';

export interface SpecialHandler {
  customOperationOptions: INodePropertyOptions[];
  customProperties: INodeProperties[];
  execute(
    this: IExecuteFunctions,
    operation: string,
    index: number,
  ): Promise<INodeExecutionData[]>;
}

export const specialHandlers: Record<'goals' | 'metrics', SpecialHandler> = {
  goals: goalHandler,
  metrics: metricHandler,
};
