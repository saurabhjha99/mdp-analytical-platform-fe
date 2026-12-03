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
import type { SubjectPickerSource } from 'src/features/subjects/SubjectPicker';

export interface DashboardEntry {
  type: 'dashboard';
  id: number;
}

export interface LinkEntry {
  type: 'link';
  title: string;
  url: string;
}

export type Entry = DashboardEntry | LinkEntry;

export interface Section {
  title: string;
  items: Entry[];
}

/** A navigation entry as shown to the app's audience. */
export interface ShownEntry {
  type: 'dashboard' | 'link';
  id?: number;
  title: string;
  url: string;
}

export interface ShownSection {
  title: string;
  items: ShownEntry[];
}

export interface AppSummary {
  uuid: string;
  name: string;
  description: string | null;
  published: boolean;
  workspace: { uuid: string; name: string };
  can_manage: boolean;
  modified: string | null;
}

export interface WorkspaceDashboard {
  id: number;
  title: string;
  published: boolean;
}

export interface AppDetail extends AppSummary {
  navigation: ShownSection[];
  navigation_source?: Section[];
  audience?: (SubjectPickerSource & { id: number; label: string })[];
  dashboards?: WorkspaceDashboard[];
}

export interface AppInput {
  name: string;
  description: string;
  navigation: Section[];
  audience: number[];
  published: boolean;
}

const BASE = '/api/v1/workspace_app';

async function describeError(response: unknown): Promise<string> {
  const error = await getClientErrorObject(response as Response);
  const { message } = error as { message?: unknown };
  if (typeof message === 'string') return message;
  return error.error || t('Something went wrong.');
}

async function call<T>(
  method: 'get' | 'post' | 'put' | 'delete',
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
    throw new Error(await describeError(response));
  }
}

export const listApps = () =>
  call<{ result: AppSummary[] }>('get', `${BASE}/`).then(r => r.result);

export const getApp = (uuid: string) =>
  call<AppDetail>('get', `${BASE}/${uuid}`);

export const workspaceApps = (workspaceUuid: string) =>
  call<{
    result: AppSummary[];
    can_manage: boolean;
    dashboards: WorkspaceDashboard[];
  }>('get', `${BASE}/workspace/${workspaceUuid}`);

export const createApp = (workspaceUuid: string, input: AppInput) =>
  call<AppDetail>('post', `${BASE}/`, { ...input, workspace: workspaceUuid });

export const updateApp = (uuid: string, input: AppInput) =>
  call<AppDetail>('put', `${BASE}/${uuid}`, input);

export const deleteApp = (uuid: string) =>
  call<{ message: string }>('delete', `${BASE}/${uuid}`);

export const appUrl = (uuid: string, dashboardId?: number) =>
  `/app/${uuid}/${dashboardId ? `?dashboard=${dashboardId}` : ''}`;

/** The first dashboard of the navigation, opened when the app opens. */
export function firstDashboard(sections: ShownSection[]): ShownEntry | null {
  for (const section of sections) {
    const found = section.items.find(item => item.type === 'dashboard');
    if (found) return found;
  }
  return null;
}

/** Move an element of a list one place up (-1) or down (1). */
export function move<T>(list: T[], index: number, by: -1 | 1): T[] {
  const target = index + by;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}
