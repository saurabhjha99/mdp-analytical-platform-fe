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

export type BookmarkScope = 'report' | 'personal';

export interface Bookmark {
  id: string;
  name: string;
  /** The dashboard permalink the bookmark opens. */
  permalink: string;
  created_by: number | null;
  created_on: string;
}

export interface DashboardBookmarks {
  report: Bookmark[];
  personal: Bookmark[];
  can_edit_report: boolean;
}

const base = (dashboardId: number) =>
  `/api/v1/dashboard_bookmark/${dashboardId}`;

async function call<T>(request: () => Promise<{ json: unknown }>): Promise<T> {
  try {
    return (await request()).json as T;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || String(response));
  }
}

export const loadBookmarks = async (dashboardId: number) =>
  (
    await call<{ result: DashboardBookmarks }>(() =>
      SupersetClient.get({ endpoint: base(dashboardId) }),
    )
  ).result;

export const addBookmark = async (
  dashboardId: number,
  name: string,
  scope: BookmarkScope,
  permalink: string,
) =>
  (
    await call<{ result: Bookmark }>(() =>
      SupersetClient.post({
        endpoint: base(dashboardId),
        jsonPayload: { name, scope, permalink },
      }),
    )
  ).result;

export const renameBookmark = (
  dashboardId: number,
  id: string,
  scope: BookmarkScope,
  name: string,
) =>
  call(() =>
    SupersetClient.put({
      endpoint: `${base(dashboardId)}/${id}`,
      jsonPayload: { scope, name },
    }),
  );

export const deleteBookmark = (
  dashboardId: number,
  id: string,
  scope: BookmarkScope,
) =>
  call(() =>
    SupersetClient.delete({
      endpoint: `${base(dashboardId)}/${id}?scope=${scope}`,
    }),
  );

/** Where a bookmark opens: its permalink, which restores the view. */
export const bookmarkUrl = (bookmark: Bookmark) =>
  `/superset/dashboard/p/${bookmark.permalink}/`;
