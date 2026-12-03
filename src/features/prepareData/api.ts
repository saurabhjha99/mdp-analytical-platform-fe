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
  ColumnProfile,
  PREPARE_EXTRA_KEY,
  PreviewResult,
  Recipe,
  TableProfile,
} from './types';

async function describeError(response: unknown): Promise<string> {
  const error = await getClientErrorObject(response as Response);
  const { message } = error as { message?: unknown };
  if (typeof message === 'string') return message;
  if (message && typeof message === 'object') {
    return Object.entries(message as Record<string, unknown>)
      .map(([field, problems]) =>
        Array.isArray(problems)
          ? `${field}: ${problems.join(' ')}`
          : `${field}: ${String(problems)}`,
      )
      .join('\n');
  }
  return error.error || 'Something went wrong.';
}

/** Rows after the first ``upto`` steps (all steps when omitted). */
export async function previewRecipe(
  recipe: Recipe,
  upto?: number,
  rowLimit = 100,
): Promise<PreviewResult> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: '/api/v1/prepare/preview',
      jsonPayload: { recipe, upto, row_limit: rowLimit },
    });
    return (json as { result: PreviewResult }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

async function profile<T>(payload: Record<string, unknown>): Promise<T> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: '/api/v1/prepare/profile',
      jsonPayload: payload,
    });
    return (json as { result: T }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

/** Quality and statistics of every column after the first ``upto`` steps. */
export const profileRecipe = (recipe: Recipe, upto: number, sample: boolean) =>
  profile<TableProfile>({ recipe, upto, sample });

/** One column's statistics and value distribution. */
export const profileColumn = (
  recipe: Recipe,
  upto: number,
  sample: boolean,
  column: string,
) => profile<ColumnProfile>({ recipe, upto, sample, column });

export interface SavedDataset {
  id: number;
  table_name: string;
}

export async function saveRecipe(
  recipe: Recipe,
  tableName: string,
  datasetId?: number,
): Promise<SavedDataset> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: '/api/v1/prepare/save',
      jsonPayload: {
        recipe,
        table_name: tableName,
        ...(datasetId ? { dataset_id: datasetId } : {}),
      },
    });
    return (json as { result: SavedDataset }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

export interface DatasetSummary {
  id: number;
  table_name: string;
  recipe: Recipe | null;
}

/** A dataset's name and, for a prepared dataset, its recipe. */
export async function loadDataset(id: number): Promise<DatasetSummary> {
  try {
    const query = rison.encode({ columns: ['id', 'table_name', 'extra'] });
    const { json } = await SupersetClient.get({
      endpoint: `/api/v1/dataset/${id}?q=${query}`,
    });
    const { result } = json as {
      result: { id: number; table_name: string; extra?: string | null };
    };
    let recipe: Recipe | null = null;
    try {
      const extra = result.extra ? JSON.parse(result.extra) : {};
      recipe = extra?.[PREPARE_EXTRA_KEY] ?? null;
    } catch {
      recipe = null;
    }
    return { id: result.id, table_name: result.table_name, recipe };
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

/** Options for an AsyncSelect of datasets the user can read. */
export function loadDatasetOptions(search = '', page = 0, pageSize = 50) {
  const query = rison.encode({
    columns: ['id', 'table_name', 'database.database_name', 'schema'],
    filters: search ? [{ col: 'table_name', opr: 'ct', value: search }] : [],
    order_column: 'table_name',
    order_direction: 'asc',
    page,
    page_size: pageSize,
  });
  return SupersetClient.get({ endpoint: `/api/v1/dataset/?q=${query}` }).then(
    ({ json }) => {
      const { result, count } = json as {
        result: {
          id: number;
          table_name: string;
          schema?: string | null;
          database: { database_name: string };
        }[];
        count: number;
      };
      return {
        data: result.map(item => ({
          value: item.id,
          label: `${item.table_name} (${item.database.database_name}${
            item.schema ? `.${item.schema}` : ''
          })`,
        })),
        totalCount: count,
      };
    },
  );
}
