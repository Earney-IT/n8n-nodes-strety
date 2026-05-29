/**
 * Special handler for the Metric resource.
 *
 * Custom operations implemented here:
 *   listCheckIns     GET    metrics/{metricId}/check_ins  (returnAll / limit)
 *   getCheckIn       GET    metrics/{metricId}/check_ins/{checkInId}
 *   createCheckIn    POST   metrics/{metricId}/check_ins
 *   updateCheckIn    GET etag → PATCH metrics/{metricId}/check_ins/{checkInId} If-Match
 *   deleteCheckIn    DELETE metrics/{metricId}/check_ins/{checkInId}
 *
 * All standard CRUD operations (getAll, get, create, update, delete) delegate
 * to executeGeneric with the metric descriptor.
 *
 * Note: JSON:API type for metric check-ins is 'metric_check_ins' — best-guess,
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
import { descriptor } from '../../registry/resources/metric';
import {
  stretyApiRequest,
  stretyApiRequestAllItems,
  stretyGetETag,
} from '../../shared/transport';
import { buildJsonApiBody, flattenResource } from '../../shared/jsonapi';

// ─── Custom operation options ─────────────────────────────────────────────────

export const customOperationOptions: INodePropertyOptions[] = [
  {
    name: 'Create Check-In',
    value: 'createCheckIn',
    action: 'Create a check-in on a metric',
    description: 'Record a new scorecard measurement check-in for the specified metric',
  },
  {
    name: 'Delete Check-In',
    value: 'deleteCheckIn',
    action: 'Delete a check-in from a metric',
    description: 'Permanently delete a check-in record from the specified metric',
  },
  {
    name: 'Get Check-In',
    value: 'getCheckIn',
    action: 'Get a check-in on a metric',
    description: 'Retrieve a single check-in record for the specified metric by check-in ID',
  },
  {
    name: 'List Check-Ins',
    value: 'listCheckIns',
    action: 'List check-ins on a metric',
    description: 'Retrieve all scorecard check-ins for the specified metric',
  },
  {
    name: 'Update Check-In',
    value: 'updateCheckIn',
    action: 'Update a check-in on a metric',
    description: 'Update the measured value, note, or date on an existing metric check-in (uses ETag concurrency)',
  },
];

// ─── Custom properties ────────────────────────────────────────────────────────

export const customProperties: INodeProperties[] = [
  // ── listCheckIns ───────────────────────────────────────────────────────────
  {
    displayName: 'Metric ID',
    name: 'metricId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the metric whose check-ins to list',
    displayOptions: { show: { resource: ['metric'], operation: ['listCheckIns'] } },
  },
  {
    displayName: 'Return All',
    name: 'returnAll',
    type: 'boolean',
    default: false,
    description: 'Whether to return all results or only up to a given limit',
    displayOptions: { show: { resource: ['metric'], operation: ['listCheckIns'] } },
  },
  {
    displayName: 'Limit',
    name: 'limit',
    type: 'number',
    typeOptions: { minValue: 1 },
    default: 50,
    description: 'Max number of results to return',
    displayOptions: {
      show: { resource: ['metric'], operation: ['listCheckIns'], returnAll: [false] },
    },
  },

  // ── getCheckIn ─────────────────────────────────────────────────────────────
  {
    displayName: 'Metric ID',
    name: 'metricId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the metric that owns the check-in',
    displayOptions: { show: { resource: ['metric'], operation: ['getCheckIn'] } },
  },
  {
    displayName: 'Check-In ID',
    name: 'checkInId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the check-in to retrieve',
    displayOptions: { show: { resource: ['metric'], operation: ['getCheckIn'] } },
  },

  // ── createCheckIn ──────────────────────────────────────────────────────────
  {
    displayName: 'Metric ID',
    name: 'metricId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the metric on which to record the check-in measurement',
    displayOptions: { show: { resource: ['metric'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Value',
    name: 'value',
    type: 'string',
    default: '',
    description: 'Measured value for this scorecard check-in (numeric or string as required by the metric)',
    displayOptions: { show: { resource: ['metric'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Date',
    name: 'date',
    type: 'string',
    default: '',
    placeholder: 'YYYY-MM-DD',
    description: 'ISO 8601 date for this scorecard check-in (e.g. 2024-03-31)',
    displayOptions: { show: { resource: ['metric'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Note',
    name: 'note',
    type: 'string',
    default: '',
    description: 'Optional narrative note for this scorecard entry',
    displayOptions: { show: { resource: ['metric'], operation: ['createCheckIn'] } },
  },
  {
    displayName: 'Fields (JSON)',
    name: 'fields',
    type: 'json',
    default: '{}',
    description:
      'Additional check-in attributes as a JSON object, merged into the request body',
    displayOptions: { show: { resource: ['metric'], operation: ['createCheckIn'] } },
  },

  // ── updateCheckIn ──────────────────────────────────────────────────────────
  {
    displayName: 'Metric ID',
    name: 'metricId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the metric that owns the check-in to update',
    displayOptions: { show: { resource: ['metric'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Check-In ID',
    name: 'checkInId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the check-in to update',
    displayOptions: { show: { resource: ['metric'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Value',
    name: 'value',
    type: 'string',
    default: '',
    description: 'Updated measured value for this scorecard check-in',
    displayOptions: { show: { resource: ['metric'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Date',
    name: 'date',
    type: 'string',
    default: '',
    placeholder: 'YYYY-MM-DD',
    description: 'Updated ISO 8601 date for this scorecard check-in',
    displayOptions: { show: { resource: ['metric'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Note',
    name: 'note',
    type: 'string',
    default: '',
    description: 'Updated narrative note for this scorecard entry',
    displayOptions: { show: { resource: ['metric'], operation: ['updateCheckIn'] } },
  },
  {
    displayName: 'Fields (JSON)',
    name: 'fields',
    type: 'json',
    default: '{}',
    description:
      'Additional check-in attributes as a JSON object, merged into the request body',
    displayOptions: { show: { resource: ['metric'], operation: ['updateCheckIn'] } },
  },

  // ── deleteCheckIn ──────────────────────────────────────────────────────────
  {
    displayName: 'Metric ID',
    name: 'metricId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the metric that owns the check-in to delete',
    displayOptions: { show: { resource: ['metric'], operation: ['deleteCheckIn'] } },
  },
  {
    displayName: 'Check-In ID',
    name: 'checkInId',
    type: 'string',
    default: '',
    required: true,
    description: 'The ID of the check-in to permanently delete',
    displayOptions: { show: { resource: ['metric'], operation: ['deleteCheckIn'] } },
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
  const date = ctx.getNodeParameter('date', index, '') as string;
  const note = ctx.getNodeParameter('note', index, '') as string;
  const fieldsRaw = ctx.getNodeParameter('fields', index, '{}') as string | IDataObject;
  const extra: IDataObject =
    typeof fieldsRaw === 'string'
      ? (JSON.parse(fieldsRaw) as IDataObject)
      : fieldsRaw;

  if (value !== '') attributes.value = value;
  if (date !== '') attributes.date = date;
  if (note !== '') attributes.note = note;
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
    case 'listCheckIns': {
      const metricId = this.getNodeParameter('metricId', index, '') as string;
      if (!metricId) {
        throw new NodeOperationError(this.getNode(), '"metricId" is required for operation "listCheckIns".', {
          itemIndex: index,
        });
      }
      const returnAll = this.getNodeParameter('returnAll', index, false) as boolean;
      const path = `metrics/${metricId}/check_ins`;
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
      const metricId = this.getNodeParameter('metricId', index, '') as string;
      const checkInId = this.getNodeParameter('checkInId', index, '') as string;
      if (!metricId) {
        throw new NodeOperationError(this.getNode(), '"metricId" is required for operation "getCheckIn".', {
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
        `metrics/${metricId}/check_ins/${checkInId}`,
      )) as { data?: IDataObject };
      return this.helpers.returnJsonArray([flattenResource(resp.data)]);
    }

    case 'createCheckIn': {
      const metricId = this.getNodeParameter('metricId', index, '') as string;
      if (!metricId) {
        throw new NodeOperationError(this.getNode(), '"metricId" is required for operation "createCheckIn".', {
          itemIndex: index,
        });
      }
      const attributes = collectCheckInAttributes(this, index);
      const body = buildJsonApiBody('metric_check_ins', attributes);
      const resp = (await stretyApiRequest.call(
        this,
        'POST',
        `metrics/${metricId}/check_ins`,
        {},
        body,
      )) as { data?: IDataObject };
      return this.helpers.returnJsonArray([flattenResource(resp.data)]);
    }

    case 'updateCheckIn': {
      const metricId = this.getNodeParameter('metricId', index, '') as string;
      const checkInId = this.getNodeParameter('checkInId', index, '') as string;
      if (!metricId) {
        throw new NodeOperationError(this.getNode(), '"metricId" is required for operation "updateCheckIn".', {
          itemIndex: index,
        });
      }
      if (!checkInId) {
        throw new NodeOperationError(this.getNode(), '"checkInId" is required for operation "updateCheckIn".', {
          itemIndex: index,
        });
      }
      const path = `metrics/${metricId}/check_ins/${checkInId}`;
      const etag = await stretyGetETag.call(this, path);
      const attributes = collectCheckInAttributes(this, index);
      const body = buildJsonApiBody('metric_check_ins', attributes, undefined, checkInId);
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
      const metricId = this.getNodeParameter('metricId', index, '') as string;
      const checkInId = this.getNodeParameter('checkInId', index, '') as string;
      if (!metricId) {
        throw new NodeOperationError(this.getNode(), '"metricId" is required for operation "deleteCheckIn".', {
          itemIndex: index,
        });
      }
      if (!checkInId) {
        throw new NodeOperationError(this.getNode(), '"checkInId" is required for operation "deleteCheckIn".', {
          itemIndex: index,
        });
      }
      await stretyApiRequest.call(
        this,
        'DELETE',
        `metrics/${metricId}/check_ins/${checkInId}`,
      );
      return this.helpers.returnJsonArray([{ success: true, id: checkInId }]);
    }

    default: {
      throw new NodeOperationError(
        this.getNode(),
        `Unknown metric operation: "${operation}"`,
        { itemIndex: index },
      );
    }
  }
}
