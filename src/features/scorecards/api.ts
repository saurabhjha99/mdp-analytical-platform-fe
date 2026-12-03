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
import { t } from '@apache-superset/core/translation';

export type GoalStatus =
  | 'on_track'
  | 'at_risk'
  | 'behind'
  | 'overdue'
  | 'completed'
  | 'not_started';

export const STATUSES: Record<GoalStatus, { label: string; color: string }> = {
  not_started: { label: t('Not started'), color: 'default' },
  on_track: { label: t('On track'), color: 'success' },
  at_risk: { label: t('At risk'), color: 'warning' },
  behind: { label: t('Behind'), color: 'error' },
  overdue: { label: t('Overdue'), color: 'error' },
  completed: { label: t('Completed'), color: 'processing' },
};

export interface CheckIn {
  id: number;
  value: number | null;
  status: GoalStatus | null;
  note: string | null;
  by: string | null;
  on: string | null;
}

export interface Goal {
  id: number;
  name: string;
  owner: { id: number | null; name: string | null };
  chart: { id: number; name: string } | null;
  value_hidden: boolean;
  value: number | null;
  start_value: number | null;
  target: number;
  lower_is_better: boolean;
  start_date: string | null;
  due_date: string | null;
  number_format: string | null;
  progress: number | null;
  status: GoalStatus | null;
  status_by_hand: boolean;
  can_check_in: boolean;
  check_ins: CheckIn[];
}

export interface ScorecardSummary {
  uuid: string;
  name: string;
  description: string | null;
  author: string | null;
  goal_count: number;
  can_edit: boolean;
}

export interface ScorecardDetail extends ScorecardSummary {
  view_roles: string[];
  goals: Goal[];
}

export interface CardBody {
  name: string;
  description: string | null;
  view_roles: string[];
}

export interface GoalBody {
  name: string;
  owner_id: number | null;
  chart_id: number | null;
  start_value: number | null;
  target: number;
  lower_is_better: boolean;
  start_date: string | null;
  due_date: string | null;
  number_format: string | null;
}

export interface Choices {
  people: { id: number; name: string }[];
  roles: string[];
}

const BASE = '/api/v1/scorecard/';

async function call<T>(
  method: 'get' | 'post' | 'put' | 'delete',
  path = '',
  jsonPayload?: object,
): Promise<T> {
  try {
    const { json } = await SupersetClient[method]({
      endpoint: `${BASE}${path}`,
      ...(jsonPayload ? { jsonPayload } : {}),
    });
    return (json as { result: T }).result;
  } catch (response) {
    const error = await getClientErrorObject(response);
    throw new Error(error.message || error.error || t('Something went wrong'));
  }
}

export const listCards = () => call<ScorecardSummary[]>('get');
export const loadCard = (uuid: string) => call<ScorecardDetail>('get', uuid);
export const saveCard = (body: CardBody, uuid?: string) =>
  call<ScorecardDetail>(uuid ? 'put' : 'post', uuid ?? '', body);
export const deleteCard = (uuid: string) => call('delete', uuid);
export const loadChoices = (q = '') =>
  call<Choices>('get', `people?q=${encodeURIComponent(q)}`);
export const saveGoal = (uuid: string, body: GoalBody, id?: number) =>
  call<Goal>(id ? 'put' : 'post', `${uuid}/goals${id ? `/${id}` : ''}`, body);
export const deleteGoal = (uuid: string, id: number) =>
  call('delete', `${uuid}/goals/${id}`);
export const checkIn = (
  uuid: string,
  id: number,
  body: Pick<CheckIn, 'value' | 'status' | 'note'>,
) => call<Goal>('post', `${uuid}/goals/${id}/check_ins`, body);

/** Big Number charts whose name contains ``search``. */
export async function searchCharts(search: string) {
  const { json } = await SupersetClient.get({
    endpoint: `/api/v1/chart/?q=${rison.encode_uri({
      columns: ['id', 'slice_name'],
      filters: [
        {
          col: 'viz_type',
          opr: 'in',
          value: ['big_number', 'big_number_total'],
        },
        ...(search ? [{ col: 'slice_name', opr: 'ct', value: search }] : []),
      ],
      page: 0,
      page_size: 50,
    })}`,
  });
  return (json as { result: { id: number; slice_name: string }[] }).result.map(
    c => ({ value: c.id, label: c.slice_name }),
  );
}
