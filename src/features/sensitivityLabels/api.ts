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
import { t } from '@apache-superset/core/translation';

export type Kind = 'dashboard' | 'chart' | 'dataset';

export interface Label {
  id: string;
  name: string;
  color: string;
  description: string;
  export: 'allow' | 'block_data' | 'block_all';
  rank: number;
}

export interface ItemLabel {
  label: Label | null;
  effective: Label | null;
  inherited_from: string | null;
  justification: string | null;
  can_set: boolean;
}

const BASE = '/api/v1/sensitivity_label/';

async function call<T>(
  method: 'get' | 'put',
  endpoint: string,
  body?: object,
): Promise<T> {
  try {
    const { json } = await SupersetClient[method]({
      endpoint,
      ...(body ? { jsonPayload: body } : {}),
    });
    return json as T;
  } catch (response) {
    const error = await getClientErrorObject(response as Response);
    const { message } = error as { message?: unknown };
    throw new Error(
      typeof message === 'string'
        ? message
        : error.error || t('Something went wrong.'),
    );
  }
}

let catalog: Promise<Label[]> | null = null;

/** The labels (fetched once per page). */
export function loadCatalog(): Promise<Label[]> {
  if (!catalog) {
    catalog = call<{ result: Label[] }>('get', BASE).then(r => r.result);
    catalog.catch(() => {
      catalog = null;
    });
  }
  return catalog;
}

export const loadLabel = (kind: Kind, id: number) =>
  call<ItemLabel>('get', `${BASE}${kind}/${id}`);

export const saveLabel = (
  kind: Kind,
  id: number,
  label: string | null,
  justification: string,
) => call<ItemLabel>('put', `${BASE}${kind}/${id}`, { label, justification });

/** Whether moving from one label to another lowers it (needs a reason). */
export function lowers(from: Label | null, to: Label | null): boolean {
  return from !== null && (to === null || to.rank < from.rank);
}

export function policyText(label: Label): string {
  return {
    allow: t('Exports allowed; Excel files carry the label.'),
    block_data: t("Data can't be exported (CSV, Excel, Excel feeds)."),
    block_all: t("Data, images and PDFs can't be exported."),
  }[label.export];
}
