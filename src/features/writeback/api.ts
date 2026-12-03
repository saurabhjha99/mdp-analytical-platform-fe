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
import { getClientErrorObject, SupersetClient } from '@superset-ui/core';

export type FieldType =
  | 'text'
  | 'number'
  | 'integer'
  | 'date'
  | 'boolean'
  | 'choice';

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string[];
}

/** A table entries from reports are written to (va28). */
export interface WritebackTable {
  id: string;
  name: string;
  label: string;
  database_id: number;
  schema: string | null;
  fields: FieldDef[];
  key_fields: string[];
  write_roles: string[];
  dataset_id: number | null;
}

export interface WritebackForm {
  id: string;
  label: string;
  fields: FieldDef[];
  key_fields: string[];
  can_write: boolean;
}

export interface WritebackSetup {
  result: WritebackTable[];
  databases: { id: number; name: string; allow_dml: boolean }[];
  roles: string[];
}

export type EntryValue = string | number | boolean | null;

const BASE = '/api/v1/writeback/';

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    const { message } = error as { message?: unknown };
    throw new Error(
      typeof message === 'string'
        ? message
        : message
          ? Object.values(message as Record<string, unknown>)
              .flat()
              .join(' ')
          : error.error || 'Request failed',
    );
  }
}

export const loadSetup = () =>
  call<WritebackSetup>(() => SupersetClient.get({ endpoint: BASE }));

export const loadForm = async (datasetId: number) =>
  (
    await call<{ result: WritebackForm }>(() =>
      SupersetClient.get({ endpoint: `${BASE}dataset/${datasetId}` }),
    )
  ).result;

export const createTable = (table: Omit<WritebackTable, 'id' | 'dataset_id'>) =>
  call(() => SupersetClient.post({ endpoint: BASE, jsonPayload: table }));

export const closeTable = (id: string) =>
  call(() => SupersetClient.delete({ endpoint: `${BASE}${id}` }));

export const writeEntry = async (
  id: string,
  values: Record<string, EntryValue>,
) =>
  (
    await call<{ result: Record<string, EntryValue> }>(() =>
      SupersetClient.post({
        endpoint: `${BASE}${id}/entries`,
        jsonPayload: { values },
      }),
    )
  ).result;
