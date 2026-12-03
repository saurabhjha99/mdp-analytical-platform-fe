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
import GlobalSearch from './GlobalSearch';
import { step } from './api';

const mockNavigateTo = jest.fn();
jest.mock('src/utils/navigationUtils', () => ({
  navigateTo: (url: string, options: unknown) => mockNavigateTo(url, options),
}));

const RESULT = {
  dashboards: [
    {
      type: 'dashboard',
      id: 1,
      title: 'Client Portfolio',
      url: '/dashboard/1/',
    },
  ],
  charts: [
    { type: 'chart', id: 2, title: 'Top clients', url: '/explore/?slice_id=2' },
  ],
  fields: [
    {
      type: 'column',
      id: '3:client',
      title: 'Client',
      subtitle: 'cm_holdings',
      url: '/explore/?datasource_type=table&datasource_id=3',
    },
  ],
};

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  fetchMock.get('glob:*/api/v1/global_search/*', { result: RESULT });
  mockNavigateTo.mockClear();
});

test('results are grouped by kind and keyboard selection opens one', async () => {
  render(<GlobalSearch />, { useRedux: true });
  await userEvent.click(screen.getByTestId('global-search-trigger'));
  await userEvent.type(screen.getByLabelText('Search everything'), 'cli');
  expect(await screen.findByText('Client Portfolio')).toBeInTheDocument();
  expect(screen.getByText('Dashboards')).toBeInTheDocument();
  expect(screen.getByText('Fields')).toBeInTheDocument();
  expect(screen.getByText('cm_holdings')).toBeInTheDocument();
  await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
  expect(mockNavigateTo).toHaveBeenCalledWith(
    '/explore/?datasource_type=table&datasource_id=3',
    { assign: true },
  );
});

test('a single character does not search', async () => {
  render(<GlobalSearch />, { useRedux: true });
  await userEvent.click(screen.getByTestId('global-search-trigger'));
  await userEvent.type(screen.getByLabelText('Search everything'), 'c');
  await waitFor(() =>
    expect(
      screen.getByText(/workspaces and apps you can open/),
    ).toBeInTheDocument(),
  );
  expect(fetchMock.callHistory.calls()).toHaveLength(0);
});

test('Ctrl+K opens the search', async () => {
  render(<GlobalSearch />, { useRedux: true });
  await userEvent.keyboard('{Control>}k{/Control}');
  expect(await screen.findByLabelText('Search everything')).toBeInTheDocument();
});

test('selection wraps around', () => {
  expect(step(2, 1, 3)).toBe(0);
  expect(step(0, -1, 3)).toBe(2);
  expect(step(0, 1, 0)).toBe(-1);
});
