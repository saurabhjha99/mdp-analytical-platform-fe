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
import rison from 'rison';
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';

export type WorkspaceRole = 'admin' | 'member' | 'contributor' | 'viewer';
export type ItemType = 'dashboard' | 'chart' | 'dataset';

export const ROLES: WorkspaceRole[] = [
  'admin',
  'member',
  'contributor',
  'viewer',
];

const RANK: Record<WorkspaceRole, number> = {
  viewer: 1,
  contributor: 2,
  member: 3,
  admin: 4,
};

export function atLeast(role: WorkspaceRole | null, wanted: WorkspaceRole) {
  return role !== null && RANK[role] >= RANK[wanted];
}

export function roleLabel(role: WorkspaceRole): string {
  return {
    admin: t('Admin'),
    member: t('Member'),
    contributor: t('Contributor'),
    viewer: t('Viewer'),
  }[role];
}

export function roleHelp(role: WorkspaceRole): string {
  return {
    admin: t(
      'Everything, including deleting the workspace and managing admins',
    ),
    member: t('Adds content and people (except admins)'),
    contributor: t('Adds, edits and removes content'),
    viewer: t('Sees the content'),
  }[role];
}

export function itemTypeLabel(type: ItemType): string {
  return {
    dashboard: t('Dashboard'),
    chart: t('Chart'),
    dataset: t('Dataset'),
  }[type];
}

export interface WorkspaceSummary {
  uuid: string;
  name: string;
  description: string | null;
  my_role: WorkspaceRole | null;
  members: number;
  items: number;
  modified: string | null;
}

export interface WorkspaceMember {
  user_id: number;
  name: string;
  username: string;
  role: WorkspaceRole;
  is_me: boolean;
}

export interface WorkspaceItem {
  type: ItemType;
  id: number;
  name: string;
  url: string;
  modified: string | null;
  can_edit: boolean;
}

export interface Workspace extends WorkspaceSummary {
  member_list: WorkspaceMember[];
  item_list: WorkspaceItem[];
}

export interface Candidate {
  user_id: number;
  name: string;
  username: string;
}

export interface AddedItem {
  type: ItemType;
  id: number;
  name: string;
  reason?: string;
}

export interface AddResult {
  added: AddedItem[];
  skipped: AddedItem[];
  workspace: Workspace;
}

const BASE = '/api/v1/workspace';

async function describeError(response: unknown): Promise<string> {
  const error = await getClientErrorObject(response as Response);
  const { message } = error as { message?: unknown };
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) {
    return message.map(m => (m as { msg?: string }).msg ?? String(m)).join(' ');
  }
  return error.error || t('Something went wrong.');
}

async function call<T>(
  method: 'get' | 'post' | 'put' | 'delete',
  endpoint: string,
  body?: object,
): Promise<T> {
  try {
    const request = {
      endpoint,
      ...(body ? { jsonPayload: body } : {}),
    };
    const { json } = await SupersetClient[method](request);
    return json as T;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

export async function listWorkspaces() {
  return call<{ result: WorkspaceSummary[]; can_create: boolean }>(
    'get',
    `${BASE}/`,
  );
}

export const getWorkspace = (uuid: string) =>
  call<Workspace>('get', `${BASE}/${uuid}`);

export const createWorkspace = (name: string, description: string) =>
  call<Workspace>('post', `${BASE}/`, { name, description });

export const updateWorkspace = (
  uuid: string,
  name: string,
  description: string,
) => call<Workspace>('put', `${BASE}/${uuid}`, { name, description });

export const deleteWorkspace = (uuid: string) =>
  call<{ message: string }>('delete', `${BASE}/${uuid}`);

export async function findCandidates(uuid: string, q: string) {
  const { result } = await call<{ result: Candidate[] }>(
    'get',
    `${BASE}/${uuid}/candidates?q=${encodeURIComponent(q)}`,
  );
  return result;
}

export const addMember = (uuid: string, userId: number, role: WorkspaceRole) =>
  call<Workspace>('post', `${BASE}/${uuid}/members`, {
    user_id: userId,
    role,
  });

export const setRole = (uuid: string, userId: number, role: WorkspaceRole) =>
  call<Workspace>('put', `${BASE}/${uuid}/members/${userId}`, { role });

export const removeMember = (uuid: string, userId: number) =>
  call<Workspace | { left: true }>(
    'delete',
    `${BASE}/${uuid}/members/${userId}`,
  );

export const addItem = (
  uuid: string,
  type: ItemType,
  id: number,
  withRelated: boolean,
) =>
  call<AddResult>('post', `${BASE}/${uuid}/items`, {
    type,
    id,
    with_related: withRelated,
  });

export const removeItem = (uuid: string, type: ItemType, id: number) =>
  call<Workspace>('delete', `${BASE}/${uuid}/items/${type}/${id}`);

const SEARCH: Record<ItemType, { endpoint: string; column: string }> = {
  dashboard: { endpoint: '/api/v1/dashboard/', column: 'dashboard_title' },
  chart: { endpoint: '/api/v1/chart/', column: 'slice_name' },
  dataset: { endpoint: '/api/v1/dataset/', column: 'table_name' },
};

/** Items of a type the user can see, by name, for the add-content picker. */
export async function searchItems(
  type: ItemType,
  search: string,
  page: number,
  pageSize: number,
) {
  const { endpoint, column } = SEARCH[type];
  const query = rison.encode({
    columns: ['id', column],
    filters: search ? [{ col: column, opr: 'ct', value: search }] : [],
    order_column: column,
    order_direction: 'asc',
    page,
    page_size: pageSize,
  });
  const { result, count } = await call<{
    result: Record<string, string | number>[];
    count: number;
  }>('get', `${endpoint}?q=${query}`);
  return {
    data: result.map(row => ({
      value: Number(row.id),
      label: String(row[column]),
    })),
    totalCount: count,
  };
}
