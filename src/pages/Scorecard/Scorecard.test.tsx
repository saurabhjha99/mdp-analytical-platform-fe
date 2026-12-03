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
import fetchMock from 'fetch-mock';
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import { Route } from 'react-router-dom';
import { Goal } from 'src/features/scorecards/api';
import { toNumber } from 'src/features/scorecards/modals';
import Scorecard from '.';

const goal: Goal = {
  id: 3,
  name: 'New clients',
  owner: { id: 5, name: 'Ana Rao' },
  chart: null,
  value_hidden: false,
  value: 48,
  start_value: null,
  target: 50,
  lower_is_better: false,
  start_date: null,
  due_date: '2027-03-31',
  number_format: null,
  progress: 0.96,
  status: 'on_track',
  status_by_hand: false,
  can_check_in: true,
  check_ins: [
    {
      id: 1,
      value: 48,
      status: null,
      note: 'Two signing',
      by: 'Ana Rao',
      on: '2026-12-03T10:00:00',
    },
  ],
};
const card = {
  uuid: 'abc',
  name: 'Desk 2026',
  description: null,
  author: 'Al',
  goal_count: 2,
  can_edit: false,
  view_roles: [],
  goals: [
    goal,
    {
      ...goal,
      id: 4,
      name: 'Trades',
      chart: { id: 139, name: 'Executed' },
      value: null,
      value_hidden: true,
      progress: null,
      status: null,
      can_check_in: false,
      check_ins: [],
    },
  ],
};
const CHECK = 'glob:*/api/v1/scorecard/abc/goals/3/check_ins';

beforeEach(() => {
  fetchMock.get('glob:*/api/v1/scorecard/abc', { result: card });
  window.history.pushState({}, '', '/scorecard/abc/');
});
afterEach(() => fetchMock.clearHistory().removeRoutes());

const show = () =>
  render(
    <Route path="/scorecard/:uuid/">
      <Scorecard />
    </Route>,
    { useRedux: true, useRouter: true },
  );

test('shows progress, and says when a value is not theirs to see', async () => {
  show();
  expect(await screen.findByText('New clients')).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveValue(96);
  expect(screen.getByText('Value not available to you')).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Edit' }),
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'History (1)' }));
  expect(screen.getByText('Two signing')).toBeInTheDocument();
});

test('the owner checks in', async () => {
  fetchMock.post(CHECK, { status: 201, body: { result: goal } });
  show();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Check in' }),
  );
  await userEvent.type(await screen.findByLabelText('Value'), '51');
  await userEvent.type(screen.getByLabelText('Note'), 'Done');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(fetchMock.callHistory.called(CHECK)).toBe(true));
  expect(
    JSON.parse(fetchMock.callHistory.lastCall(CHECK)?.options.body as string),
  ).toEqual({ value: 51, status: null, note: 'Done' });
});

test('numbers as typed', () => {
  expect(toNumber('')).toBeNull();
  expect(toNumber('0')).toBe(0);
  expect(toNumber('abc')).toBeNull();
});
