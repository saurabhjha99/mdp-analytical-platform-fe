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
import { ShareModal } from './ShareModal';

const ACCESS = 'glob:*/api/v1/dashboard/7';
const PUT = 'glob:*/api/v1/dashboard/7';
const NOTIFY = 'glob:*/api/v1/share/notify';

const props = {
  resource: 'dashboard' as const,
  id: 7,
  title: 'Sales',
  link: 'http://bi/superset/dashboard/7/',
  show: true,
  onHide: jest.fn(),
};

const setAccess = (editors: object[], viewers: object[]) => {
  fetchMock.removeRoute('access');
  fetchMock.get(ACCESS, { result: { editors, viewers } }, { name: 'access' });
};

beforeEach(() => {
  fetchMock.clearHistory();
  fetchMock.removeRoutes();
  setAccess([{ id: 1, label: 'Ana Admin', type: 1 }], []);
  fetchMock.put(PUT, { id: 7, result: {} }, { name: 'save' });
  fetchMock.post(NOTIFY, { result: { sent: 1, failed: 0 } });
});

test('shows who has access and that the dashboard is open', async () => {
  render(<ShareModal {...props} canManage />, { useRedux: true });
  expect(await screen.findByText('Ana Admin')).toBeInTheDocument();
  expect(screen.getByTestId('share-access-mode')).toHaveTextContent(
    'Anyone who can read the data can view',
  );
  expect(screen.getByTestId('share-submit')).toBeDisabled();
});

test('a private dashboard says so and warns about the last viewer', async () => {
  setAccess(
    [{ id: 1, label: 'Ana Admin', type: 1 }],
    [{ id: 3, label: 'Sales team', type: 3 }],
  );
  render(<ShareModal {...props} canManage />, { useRedux: true });
  expect(await screen.findByText('Sales team')).toBeInTheDocument();
  expect(screen.getByTestId('share-access-mode')).toHaveTextContent(
    'Only the people below and admins can open it.',
  );
  expect(
    screen.getByText(/Removing the last viewer opens this dashboard/),
  ).toBeInTheDocument();
});

test('removing someone saves the new lists', async () => {
  setAccess(
    [{ id: 1, label: 'Ana Admin', type: 1 }],
    [
      { id: 3, label: 'Sales team', type: 3 },
      { id: 4, label: 'Bo', type: 1 },
    ],
  );
  render(<ShareModal {...props} canManage />, { useRedux: true });
  userEvent.click(await screen.findByRole('button', { name: 'Remove Bo' }));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('save')).toHaveLength(1),
  );
  const body = JSON.parse(
    fetchMock.callHistory.calls('save')[0].options.body as string,
  );
  expect(body).toEqual({ editors: [1], viewers: [3] });
});

test('people who cannot manage access only see the list and the link', async () => {
  render(<ShareModal {...props} canManage={false} />, { useRedux: true });
  expect(await screen.findByText('Ana Admin')).toBeInTheDocument();
  expect(
    screen.getByText(/Only editors of this dashboard can share it/),
  ).toBeInTheDocument();
  expect(screen.queryByTestId('share-add-people')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Remove/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText('Can edit')).toBeInTheDocument();
  expect(screen.getByTestId('share-copy-link')).toBeInTheDocument();
});
