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
  selectOption,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import { navigateTo } from 'src/utils/navigationUtils';
import ViewAsBanner from './ViewAsBanner';
import ViewAsModal from './ViewAsModal';

jest.mock('src/utils/navigationUtils', () => ({
  ...jest.requireActual('src/utils/navigationUtils'),
  navigateTo: jest.fn(),
}));

beforeEach(() => {
  fetchMock.clearHistory().removeRoutes();
  (navigateTo as jest.Mock).mockClear();
});

test('shows no banner when nobody is being viewed as', () => {
  render(<ViewAsBanner />, { useRedux: true });
  expect(screen.queryByTestId('view-as-banner')).not.toBeInTheDocument();
});

test('names who is being viewed as, and stops', async () => {
  fetchMock.delete('glob:*/api/v1/view_as/', { message: 'OK' });
  render(<ViewAsBanner viewing={{ kind: 'role', id: 3, name: 'Gamma' }} />, {
    useRedux: true,
  });
  expect(screen.getByText(/Viewing as the role Gamma/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Stop viewing' }));
  await waitFor(() =>
    expect(navigateTo).toHaveBeenCalledWith('/superset/welcome/', {
      assign: true,
    }),
  );
});

test('starts viewing as the chosen person', async () => {
  fetchMock.get('glob:*/api/v1/view_as/options*', {
    result: [{ kind: 'user', id: 7, name: 'Asha R', username: 'asha' }],
  });
  fetchMock.post('glob:*/api/v1/view_as/', { result: {} });
  render(<ViewAsModal show onHide={jest.fn()} />, { useRedux: true });
  const start = screen.getByRole('button', { name: 'View as' });
  expect(start).toBeDisabled();
  await selectOption('Asha R (asha)', 'Choose a person');
  await userEvent.click(start);
  await waitFor(() => expect(navigateTo).toHaveBeenCalled());
  const [call] = fetchMock.callHistory.calls('glob:*/api/v1/view_as/');
  expect(JSON.parse(call.options?.body as string)).toEqual({
    kind: 'user',
    id: 7,
  });
});
