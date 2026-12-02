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
import type Subject from 'src/types/Subject';
import type { Access, Permission, ShareResource } from './access';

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

/** The item's editors and viewers. */
export async function loadAccess(
  resource: ShareResource,
  id: number,
): Promise<Access> {
  // The plain GET: the dashboard endpoint returns nothing for a `columns` query.
  try {
    const { json } = await SupersetClient.get({
      endpoint: `/api/v1/${resource}/${id}`,
    });
    const { result } = json as {
      result: { editors?: Subject[]; viewers?: Subject[] };
    };
    return { editors: result.editors ?? [], viewers: result.viewers ?? [] };
  } catch (response) {
    throw new Error(await describeError(response));
  }
}

/** Save the item's editors and viewers; returns what was stored. */
export async function saveAccess(
  resource: ShareResource,
  id: number,
  access: Access,
): Promise<Access> {
  try {
    await SupersetClient.put({
      endpoint: `/api/v1/${resource}/${id}`,
      jsonPayload: {
        editors: access.editors.map(s => s.id),
        viewers: access.viewers.map(s => s.id),
      },
    });
  } catch (response) {
    throw new Error(await describeError(response));
  }
  // The server may adjust the lists (it never lets an editor remove
  // themselves), so show what it kept.
  return loadAccess(resource, id);
}

/** Email the people an item was just shared with. */
export async function notifyPeople(
  resource: ShareResource,
  id: number,
  subjectIds: number[],
  permission: Permission,
  message: string,
): Promise<{ sent: number; failed: number }> {
  try {
    const { json } = await SupersetClient.post({
      endpoint: '/api/v1/share/notify',
      jsonPayload: {
        resource,
        id,
        subject_ids: subjectIds,
        permission,
        message: message.trim() || null,
      },
    });
    return (json as { result: { sent: number; failed: number } }).result;
  } catch (response) {
    throw new Error(await describeError(response));
  }
}
