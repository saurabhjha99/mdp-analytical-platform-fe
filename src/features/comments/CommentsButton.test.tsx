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
import CommentsButton from './CommentsButton';
import { segments } from './api';

const THREAD = {
  id: 7,
  body: 'Why is this down, @Parity Audience?',
  author: { id: 2, name: 'Parity Gamma' },
  created: '2 minutes ago',
  edited: false,
  mentions: [{ id: 3, name: 'Parity Audience' }],
  can_edit: true,
  can_delete: true,
  chart: { id: 5, name: 'Exposure by sector' },
  resolved: false,
  can_resolve: true,
  replies: [],
};

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  fetchMock.get('glob:*/api/v1/comment/?*', {
    result: [
      THREAD,
      { ...THREAD, id: 8, resolved: true, body: 'old', mentions: [] },
    ],
    count: 2,
    can_moderate: false,
  });
  fetchMock.get('glob:*/api/v1/dashboard/12/charts', { result: [] });
});

test('mentions are picked out of the text', () => {
  expect(segments(THREAD.body, THREAD.mentions)).toEqual([
    { text: 'Why is this down, ', mention: false },
    { text: '@Parity Audience', mention: true },
    { text: '?', mention: false },
  ]);
  expect(segments('plain', [])).toEqual([{ text: 'plain', mention: false }]);
});

test('the panel lists open threads, hides resolved ones, and posts', async () => {
  fetchMock.post('glob:*/api/v1/comment/', {
    result: [THREAD],
    count: 1,
    can_moderate: false,
    emailed: 1,
  });
  render(<CommentsButton dashboardId={12} />, { useRedux: true });
  await userEvent.click(await screen.findByTestId('comments-button'));
  expect(await screen.findByText('Exposure by sector')).toBeInTheDocument();
  expect(screen.getByText('@Parity Audience')).toBeInTheDocument();
  expect(screen.queryByText('old')).not.toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Show resolved'));
  expect(screen.getByText('old')).toBeInTheDocument();

  await userEvent.type(
    screen.getAllByTestId('comment-text')[0],
    'Looks fixed now',
  );
  await userEvent.click(screen.getAllByTestId('comment-submit')[0]);
  const posted = fetchMock.callHistory.lastCall('glob:*/api/v1/comment/', {
    method: 'POST',
  });
  expect(JSON.parse(String(posted?.options.body))).toEqual({
    dashboard_id: 12,
    body: 'Looks fixed now',
    mentions: [],
  });
});

test('a refused post keeps the text to try again', async () => {
  fetchMock.post('glob:*/api/v1/comment/', {
    status: 422,
    body: {
      message:
        "Parity Gamma can't see this dashboard. Share it with them first.",
    },
  });
  render(<CommentsButton dashboardId={12} />, { useRedux: true });
  await userEvent.click(await screen.findByTestId('comments-button'));
  const box = (await screen.findAllByTestId('comment-text'))[0];
  await userEvent.type(box, 'hello');
  await userEvent.click(screen.getAllByTestId('comment-submit')[0]);
  await waitFor(() =>
    expect(
      fetchMock.callHistory.calls('glob:*/api/v1/comment/', { method: 'POST' }),
    ).toHaveLength(1),
  );
  expect(box).toHaveValue('hello');
});
