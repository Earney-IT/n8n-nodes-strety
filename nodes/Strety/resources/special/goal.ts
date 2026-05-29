/**
 * Special handler for the Goal (Rock) resource.
 *
 * Custom operations implemented here:
 *   backlog          POST   goals/{goalId}/backlog
 *   unbacklog        DELETE goals/{goalId}/backlog
 *   listCheckIns     GET    goals/{goalId}/check_ins  (returnAll / limit)
 *   getCheckIn       GET    goals/{goalId}/check_ins/{checkInId}
 *   createCheckIn    POST   goals/{goalId}/check_ins
 *   updateCheckIn    GET etag → PATCH goals/{goalId}/check_ins/{checkInId} If-Match
 *   deleteCheckIn    DELETE goals/{goalId}/check_ins/{checkInId}
 *
 * All standard CRUD operations (getAll, get, create, update, delete) delegate
 * to executeGeneric with the goal descriptor.
 *
 * Note: JSON:API type for goal check-ins is 'goal_check_ins' — best-guess,
 * unverified against live Strety API.
 */

import {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeProperties,
  INodePropertyOptions,
  NodeOperationError,
} from 'n8n-workflow';
import { executeGeneric } from '../../engine/crud';
import { descriptor } from '../../registry/resources/goal';
import {
  stretyApiRequest,
  stretyApiRequestAllItems,
  stretyGetETag,
} from '../../shared/transport';
import { buildJsonApiBody, flattenResource } from '../../shared/jsonapi';

// ─── Custom operation options ─────────────────────────────────────────────────

export const customOperationOptions: INodePropertyOptions[] = [
  {
    name: 'Backlog',
    value: 'backlog',
    action: 'Move a goal to the backlog',
    description: 'Mark this goal (rock) as backlogged — moves it out of the active quarter',
  },
  {
    name: 'Create Check-In',
    value: 'createCheckIn',
    action: 'Create a check-in on a goal',
    description: 'Record a new progress check-in for the specified goal (rock)',
  },
  {
    name: 'Delete Check-In',
    value: 'deleteCheckIn',
    action: 'Delete a check-in from a goal',
    description: 'Permanently delete a check-in record from the specified goal',
  },
  {
    name: 'Get Check-In',
    value: 'getCheckIn',
    action: 'Get a check-in on a goal',
    description: 'Retrieve a single check-in record for the specified goal by check-in ID',
  },
  {
    name: 'List Check-Ins',
    value: 'listCheckIns',
    action: 'List check-ins on a goal',
    description: 'Retrieve all progress check-ins for the specified goal (rock)',
  },
  {
    name: 'Unbacklog',
    value: 'unbacklog',
    action: 'Remove a goal from the backlog',
    description: 'Restore a backlogged goal (rock) back to the active list',
  },
  {
    name: 'Update Check-In',
    value: 'updateCheckIn',
    action: 'Update a check-in on a goal',
    description: 'Update the progress value, note, or date on an existing goal check-in (uses ETag concurrency)',
  },
];

// ─── Custom properties ────────────────────────────────────────────────────────

export const customProperties: INodeProperties[] = [
  // ── backlog / unbacklog ────────────────────────────────────────────────────
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) to backlog',
    displayOptions: { show: { resource: ['goal'], operation: ['backlog'] } },
  },
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) to remove from the backlog',
    displayOptions: { show: { resource: ['goal'], operation: ['unbacklog'] } },
  },

  // ── listCheckIns ───────────────────────────────────────────────────────────
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) whose check-ins to list',
    displayOptions: { show: { resource: ['goal'], operation: ['listCheckIns'] } },
  },
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    description: 'Whether to return all results or only up to a given limit',
    displayOptions: { show: { resource: ['goal'], operation: ['listCheckIns'] } },
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    typeOptions: { minValue: 1 },
    default: 50,
    description: 'Max number of results to return',
    displayOptions: {
      show: { resource: ['goal'], operation: ['listCheckIns'], returnAll: [false] },
    },
  },

  // ── getCheckIn ─────────────────────────────────────────────────────────────
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) that owns the check-in',
    displayOptions: { show: { resource: ['goal'], operation: ['getCheckIn'] } },
  },
  {
    displayName: 'Check-In ID',
    name: 'checkInId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the check-in to retrieve',
    displayOptions: { show: { resource: ['goal'], operation: ['getCheckIn'] } },
  },

  // ── createCheckIn ──────────────────────────────────────────────────────────
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) on which to record the check-in',
    displayOptions: { show: { resource: ['goal'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Value',
    name: 'value',
    type: 'string',
    default: '',
    description: 'Progress value for this check-in (e.g. percentage, status string)',
    displayOptions: { show: { resource: ['goal'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Note',
    name: 'note',
    type: 'string',
    default: '',
    description: 'Optional narrative note describing progress this period',
    displayOptions: { show: { resource: ['goal'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Date',
    name: 'date',
    type: 'string',
    default: '',
    placeholder: 'YYYY-MM-DD',
    description: 'ISO 8601 date for this check-in (e.g. 2024-03-31)',
    displayOptions: { show: { resource: ['goal'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Fields (JSON)',
    name: 'fields',
    type: 'json',
    default: '{}',
    description:
      'Additional check-in attributes as a JSON object, merged into the request body',
    displayOptions: { show: { resource: ['goal'], operation: ['createCheckIn'] } },
  },

  // ── updateCheckIn ──────────────────────────────────────────────────────────
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) that owns the check-in to update',
    displayOptions: { show: { resource: ['goal'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Check-In ID',
    name: 'checkInId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the check-in to update',
    displayOptions: { show: { resource: ['goal'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Value',
    name: 'value',
    type: 'string',
    default: '',
    description: 'Updated progress value for this check-in',
    displayOptions: { show: { resource: ['goal'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Note',
    name: 'note',
    type: 'string',
    default: '',
    description: 'Updated narrative note for this check-in period',
    displayOptions: { show: { resource: ['goal'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Date',
    name: 'date',
    type: 'string',
    default: '',
    placeholder: 'YYYY-MM-DD',
    description: 'Updated ISO 8601 date for this check-in',
    displayOptions: { show: { resource: ['goal'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Fields (JSON)',
    name: 'fields',
    type: 'json',
    default: '{}',
    description:
      'Additional check-in attributes as a JSON object, merged into the request body',
    displayOptions: { show: { resource: ['goal'], operation: ['updateCheckIn'] } },
  },

  // ── deleteCheckIn ──────────────────────────────────────────────────────────
  {
    displayName: 'Goal ID',
    name: 'goalId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the goal (rock) that owns the check-in to delete',
    displayOptions: { show: { resource: ['goal'], operation: ['deleteCheckIn'] } },
  },
  {
    displayName: 'Check-In ID',
    name: 'checkInId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the check-in to permanently delete',
    displayOptions: { show: { resource: ['goal'], operation: ['deleteCheckIn'] } },
  },
];

// ─── Execute ──────────────────────────────────────────────────────────────────

const CUSTOM_OPS = new Set(customOperationOptions.map((o) => o.value as string));

/** Collect check-in attributes from named params + fields JSON passthrough. */
function collectCheckInAttributes(
  ctx: IExecuteFunctions,
  index: number,
): IDataObject {
  const attributes: IDataObject = {};
  const value = ctx.getNodeParameter('value', index, '') as string;
  const note = ctx.getNodeParameter('note', index, '') as string;
  const date = ctx.getNodeParameter('date', index, '') as string;
  const fieldsRaw = ctx.getNodeParameter('fields', index, '{}') as string | IDataObject;
  const extra: IDataObject =
    typeof fieldsRaw === 'string'
      ? (JSON.parse(fieldsRaw) as IDataObject)
      : fieldsRaw;

  if (value !== '') attributes.value = value;
  if (note !== '') attributes.note = note;
  if (date !== '') attributes.date = date;
  Object.assign(attributes, extra);
  return attributes;
}

export async function execute(
  this: IExecuteFunctions,
  operation: string,
  index: number,
): Promise<INodeExecutionData[]> {
  if (!CUSTOM_OPS.has(operation)) {
    // Delegate to generic CRUD engine
    return executeGeneric.call(this, descriptor, index);
  }

  switch (operation) {
    case 'backlog': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "backlog".', {
          itemIndex: index,
        });
      }
      const result = (await stretyApiRequest.call(
        this,
        'POST',
        `goals/${goalId}/backlog`,
      )) as IDataObject;
      return this.helpers.returnJsonArray([result ?? { success: true, id: goalId }]);
    }

    case 'unbacklog': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "unbacklog".', {
          itemIndex: index,
        });
      }
      await stretyApiRequest.call(this, 'DELETE', `goals/${goalId}/backlog`);
      return this.helpers.returnJsonArray([{ success: true, id: goalId }]);
    }

    case 'listCheckIns': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "listCheckIns".', {
          itemIndex: index,
        });
      }
      const returnAll = this.getNodeParameter('returnAll', index, false) as boolean;
      const path = `goals/${goalId}/check_ins`;
      let items: IDataObject[];
      if (returnAll) {
        items = await stretyApiRequestAllItems.call(this, path);
      } else {
        const limit = this.getNodeParameter('limit', index, 50) as number;
        const resp = (await stretyApiRequest.call(this, 'GET', path, {
          'page[size]': limit,
        })) as { data?: IDataObject[] };
        items = resp.data ?? [];
      }
      return this.helpers.returnJsonArray(items.map(flattenResource));
    }

    case 'getCheckIn': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      const checkInId = this.getNodeParameter('checkInId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "getCheckIn".', {
          itemIndex: index,
        });
      }
      if (!checkInId) {
        throw new NodeOperationError(this.getNode(), '"checkInId" is required for operation "getCheckIn".', {
          itemIndex: index,
        });
      }
      const resp = (await stretyApiRequest.call(
        this,
        'GET',
        `goals/${goalId}/check_ins/${checkInId}`,
      )) as { data?: IDataObject };
      return this.helpers.returnJsonArray([flattenResource(resp.data)]);
    }

    case 'createCheckIn': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "createCheckIn".', {
          itemIndex: index,
        });
      }
      const attributes = collectCheckInAttributes(this, index);
      const body = buildJsonApiBody('goal_check_ins', attributes);
      const resp = (await stretyApiRequest.call(
        this,
        'POST',
        `goals/${goalId}/check_ins`,
        {},
        body,
      )) as { data?: IDataObject };
      return this.helpers.returnJsonArray([flattenResource(resp.data)]);
    }

    case 'updateCheckIn': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      const checkInId = this.getNodeParameter('checkInId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "updateCheckIn".', {
          itemIndex: index,
        });
      }
      if (!checkInId) {
        throw new NodeOperationError(this.getNode(), '"checkInId" is required for operation "updateCheckIn".', {
          itemIndex: index,
        });
      }
      const path = `goals/${goalId}/check_ins/${checkInId}`;
      const etag = await stretyGetETag.call(this, path);
      const attributes = collectCheckInAttributes(this, index);
      const body = buildJsonApiBody('goal_check_ins', attributes, undefined, checkInId);
      const resp = (await stretyApiRequest.call(
        this,
        'PATCH',
        path,
        {},
        body,
        { headers: { 'If-Match': etag } },
      )) as { data?: IDataObject };
      return this.helpers.returnJsonArray([flattenResource(resp.data)]);
    }

    case 'deleteCheckIn': {
      const goalId = this.getNodeParameter('goalId', index, '') as string;
      const checkInId = this.getNodeParameter('checkInId', index, '') as string;
      if (!goalId) {
        throw new NodeOperationError(this.getNode(), '"goalId" is required for operation "deleteCheckIn".', {
          itemIndex: index,
        });
      }
      if (!checkInId) {
        throw new NodeOperationError(this.getNode(), '"checkInId" is required for operation "deleteCheckIn".', {
          itemIndex: index,
        });
      }
      await stretyApiRequest.call(this, 'DELETE', `goals/${goalId}/check_ins/${checkInId}`);
      return this.helpers.returnJsonArray([{ success: true, id: checkInId }]);
    }

    default: {
      throw new NodeOperationError(
        this.getNode(),
        `Unknown goal operation: "${operation}"`,
        { itemIndex: index },
      );
    }
  }
}
