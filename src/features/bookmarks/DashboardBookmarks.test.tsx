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
import DashboardBookmarks from './DashboardBookmarks';
import { parseHidden } from './useHiddenCharts';

jest.mock('src/utils/urlUtils', () => ({
  ...jest.requireActual('src/utils/urlUtils'),
  getDashboardPermalink: jest.fn(async () => ({ key: 'abc', url: '/p/abc/' })),
}));

const STATE = {
  dataMask: {},
  dashboardState: { activeTabs: [] },
};

beforeEach(() => fetchMock.clearHistory().removeRoutes());

test('reads hidden charts from the URL', () => {
  expect([...parseHidden('?mdp_hidden=3,12,x,-1')]).toEqual([3, 12]);
  expect(parseHidden('?other=1').size).toBe(0);
});

test('lists report and personal bookmarks and adds one', async () => {
  fetchMock.get('glob:*/api/v1/dashboard_bookmark/7', {
    result: {
      report: [{ id: 'r1', name: 'Q4 review', permalink: 'k1' }],
      personal: [{ id: 'p1', name: 'My view', permalink: 'k2' }],
      can_edit_report: true,
    },
  });
  fetchMock.post('glob:*/api/v1/dashboard_bookmark/7', { result: {} });
  render(<DashboardBookmarks dashboardId={7} />, {
    useRedux: true,
    useRouter: true,
    initialState: STATE,
  });
  await userEvent.click(screen.getByRole('button', { name: 'Bookmarks' }));
  expect(await screen.findByText('Q4 review')).toBeInTheDocument();
  expect(screen.getByText('My view')).toBeInTheDocument();
  await userEvent.click(screen.getByText('Bookmark this view…'));
  await userEvent.type(screen.getByLabelText('Bookmark name'), 'Desk view');
  await userEvent.click(screen.getByText('For everyone (report bookmark)'));
  await userEvent.click(screen.getByRole('button', { name: 'Add bookmark' }));
  await waitFor(() =>
    expect(
      fetchMock.callHistory.calls('glob:*/api/v1/dashboard_bookmark/7', {
        method: 'POST',
      }),
    ).toHaveLength(1),
  );
  const [call] = fetchMock.callHistory.calls(
    'glob:*/api/v1/dashboard_bookmark/7',
    {
      method: 'POST',
    },
  );
  expect(JSON.parse(call.options?.body as string)).toEqual({
    name: 'Desk view',
    scope: 'report',
    permalink: 'abc',
  });
});

test('non-editors only add personal bookmarks', async () => {
  fetchMock.get('glob:*/api/v1/dashboard_bookmark/7', {
    result: { report: [], personal: [], can_edit_report: false },
  });
  render(<DashboardBookmarks dashboardId={7} />, {
    useRedux: true,
    useRouter: true,
    initialState: STATE,
  });
  await userEvent.click(screen.getByRole('button', { name: 'Bookmarks' }));
  await userEvent.click(await screen.findByText('Bookmark this view…'));
  expect(
    screen.queryByText('For everyone (report bookmark)'),
  ).not.toBeInTheDocument();
});
