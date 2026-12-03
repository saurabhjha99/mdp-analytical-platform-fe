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

/** What comments are about: a dashboard (maybe one of its charts) or a chart. */
export interface Where {
  dashboard_id?: number;
  chart_id?: number;
}

export interface Person {
  id: number;
  name: string;
  username?: string;
}

export interface CommentItem {
  id: number;
  body: string;
  author: { id: number | null; name: string };
  created: string;
  edited: boolean;
  mentions: Person[];
  can_edit: boolean;
  can_delete: boolean;
}

export interface Thread extends CommentItem {
  chart: { id: number; name: string } | null;
  resolved: boolean;
  can_resolve: boolean;
  replies: CommentItem[];
}

export interface Threads {
  result: Thread[];
  count: number;
  can_moderate: boolean;
  emailed?: number;
}

const BASE = '/api/v1/comment/';

const query = (where: Where, extra: Record<string, string> = {}) =>
  new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(where)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    ),
    ...extra,
  }).toString();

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
    const error = await getClientErrorObject(response as Response);
    const { message } = error as { message?: unknown };
    throw new Error(
      typeof message === 'string'
        ? message
        : error.error || t('Something went wrong.'),
    );
  }
}

export const listComments = (where: Where) =>
  call<Threads>('get', `${BASE}?${query(where)}`);

export const findPeople = (where: Where, q: string) =>
  call<{ result: Person[] }>(
    'get',
    `${BASE}people?${query(where, { q })}`,
  ).then(r => r.result);

export const addComment = (
  where: Where,
  body: string,
  mentions: number[],
  parentId?: number,
) =>
  call<Threads>('post', BASE, {
    ...where,
    body,
    mentions,
    ...(parentId ? { parent_id: parentId } : {}),
  });

export const editComment = (
  where: Where,
  id: number,
  body: string,
  mentions: number[],
) => call<Threads>('put', `${BASE}${id}`, { ...where, body, mentions });

export const deleteComment = (where: Where, id: number) =>
  call<Threads>('delete', `${BASE}${id}?${query(where)}`);

export const setResolved = (where: Where, id: number, resolved: boolean) =>
  call<Threads>('put', `${BASE}${id}/resolved`, { ...where, resolved });

/** Split a comment into text and the @mentions in it, for display. */
export function segments(
  body: string,
  mentions: Person[],
): { text: string; mention: boolean }[] {
  const names = mentions
    .map(m => `@${m.name}`)
    .sort((a, b) => b.length - a.length);
  if (!names.length) return [{ text: body, mention: false }];
  const escaped = names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(${escaped.join('|')})`, 'g');
  return body
    .split(pattern)
    .filter(part => part !== '')
    .map(part => ({ text: part, mention: names.includes(part) }));
}

const EVENT = 'mdp:open-comments';

/** Open the comments panel from anywhere, e.g. about one chart. */
export function openComments(detail: { chartId?: number } = {}) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail }));
}

export function onOpenComments(
  listener: (detail: { chartId?: number }) => void,
): () => void {
  const handler = (event: Event) =>
    listener((event as CustomEvent<{ chartId?: number }>).detail ?? {});
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
