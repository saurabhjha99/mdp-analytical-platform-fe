/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import rison from 'rison';
import {
  CalculatedTable,
  Measure,
  MeasurePreview,
  MODEL_EXTRA_KEY,
  ModelMeasure,
  ModelPreview,
  RelationshipCheck,
  SemanticModel,
  Suggestion,
  TableInfo,
} from './types';

async function describeError(response: unknown): Promise<string> {
  const error = await getClientErrorObject(response as Response);
  const { message } = error as { message?: unknown };
  if (typeof message === 'string') return message;
  if (message && typeof message === 'object') {
    return Object.values(message as Record<string, unknown>)
      .flat()
      .map(String)
      .join(' ');
  }
  return error.error || 'Something went wrong.';
}

async function post<T>(path: string, payload: object): Promise<T> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: `/api/v1/semantic_model/${path}`,
      jsonPayload: payload,
    });
    return (json as { result: T }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

export const previewModel = (model: SemanticModel, rowLimit = 100) =>
  post<ModelPreview>('preview', { model, row_limit: rowLimit });

export const previewMeasure = (
  model: SemanticModel,
  measure: Measure,
  groupBy?: string | null,
) =>
  post<MeasurePreview>('measure_preview', {
    model,
    measure,
    group_by: groupBy || null,
  });

export const checkModel = (model: SemanticModel) =>
  post<RelationshipCheck[]>('check', { model });

export const suggestRelationships = (
  datasetIds: number[],
  factDatasetId?: number,
) =>
  post<Suggestion[]>('suggest', {
    dataset_ids: datasetIds,
    ...(factDatasetId ? { fact_dataset_id: factDatasetId } : {}),
  });

/** Roles a model can hide fields from (Admin excluded). */
export async function loadRoles(): Promise<string[]> {
  try {
    const { json } = await SupersetClient.get({
      endpoint: '/api/v1/semantic_model/roles',
    });
    return (json as { result: string[] }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

export interface SavedModel {
  id: number;
  table_name: string;
  skipped_metrics: string[];
  calculated_tables?: { id: string; name: string; dataset_id: number | null }[];
  calculated_table_problems?: string[];
  detached_tables?: string[];
}

export interface TablePreview {
  columns: string[];
  data: Record<string, string | number | boolean | null>[];
  sql: string;
}

/** A calculated table's rows, from the saved model (md05). */
export const previewCalculatedTable = (
  datasetId: number,
  table: CalculatedTable,
  rowLimit = 100,
  model?: SemanticModel,
) =>
  post<TablePreview>('calculated_table/preview', {
    dataset_id: datasetId,
    table,
    row_limit: rowLimit,
    // The model as edited, so its measures can be used before it is saved.
    ...(model ? { model } : {}),
  });

/**
 * The saved model's measures, brought up to date with the model as edited:
 * measures added since the last save are included, removed ones left out.
 */
export function withModelMeasures(
  saved: ModelMeasure[],
  model: SemanticModel,
): ModelMeasure[] {
  const current = model.measures ?? [];
  const names = new Set(current.map(m => m.name));
  const removed = (name: string) =>
    saved.some(
      m =>
        m.fromMeasure &&
        !names.has(m.name) &&
        (name === m.name || name.startsWith(`${m.name}__`)),
    );
  const kept = saved.filter(m => !removed(m.name));
  const known = new Set(kept.map(m => m.name));
  return [
    ...kept.map(m => {
      const live = current.find(c => c.name === m.name);
      return live ? { ...m, label: live.label } : m;
    }),
    ...current
      .filter(m => !known.has(m.name))
      .map(m => ({ name: m.name, label: m.label, fromMeasure: true })),
  ];
}

/** The saved model dataset's measures. */
export async function loadModelMeasures(id: number): Promise<ModelMeasure[]> {
  try {
    const query = rison.encode({
      columns: ['metrics.metric_name', 'metrics.verbose_name', 'metrics.extra'],
    });
    const { json } = await SupersetClient.get({
      endpoint: `/api/v1/dataset/${id}?q=${query}`,
    });
    const { metrics } = (
      json as {
        result: {
          metrics: {
            metric_name: string;
            verbose_name: string | null;
            extra?: string | null;
          }[];
        };
      }
    ).result;
    return metrics.map(m => ({
      name: m.metric_name,
      label: m.verbose_name || m.metric_name,
      fromMeasure: (m.extra ?? '').includes('"mdp_measure"'),
    }));
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

export const saveModel = (
  model: SemanticModel,
  tableName: string,
  datasetId?: number,
) =>
  post<SavedModel>('save', {
    model,
    table_name: tableName,
    ...(datasetId ? { dataset_id: datasetId } : {}),
  });

interface DatasetResponse {
  id: number;
  table_name: string;
  extra?: string | null;
  columns: {
    column_name: string;
    type: string | null;
    expression?: string | null;
  }[];
}

async function getDataset(id: number): Promise<DatasetResponse> {
  try {
    const query = rison.encode({
      columns: [
        'id',
        'table_name',
        'extra',
        'columns.column_name',
        'columns.type',
        'columns.expression',
      ],
    });
    const { json } = await SupersetClient.get({
      endpoint: `/api/v1/dataset/${id}?q=${query}`,
    });
    return (json as { result: DatasetResponse }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

/** A dataset's name and columns, for a card on the diagram. */
export async function loadTable(id: number): Promise<TableInfo> {
  const dataset = await getDataset(id);
  return {
    id: dataset.id,
    table_name: dataset.table_name,
    columns: dataset.columns.map(column => ({
      name: column.column_name,
      type: column.type,
      calculated: Boolean(column.expression),
    })),
  };
}

/** A saved model's dataset: its name and the model it keeps. */
export async function loadModelDataset(
  id: number,
): Promise<{ id: number; table_name: string; model: SemanticModel | null }> {
  const dataset = await getDataset(id);
  let model: SemanticModel | null = null;
  try {
    model = dataset.extra
      ? (JSON.parse(dataset.extra)?.[MODEL_EXTRA_KEY] ?? null)
      : null;
  } catch {
    model = null;
  }
  return { id: dataset.id, table_name: dataset.table_name, model };
}
