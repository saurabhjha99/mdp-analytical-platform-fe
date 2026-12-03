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
import WritebackTables, { toName } from '.';

const ALL = 'glob:*/api/v1/writeback/';

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('column names from labels', () => {
  expect(toName('Client name')).toBe('client_name');
  expect(toName('2026 target (₹)')).toBe('f_2026_target');
});

test('creates a table with a key field', async () => {
  fetchMock.get(ALL, {
    result: [],
    databases: [
      { id: 3, name: 'Demo', allow_dml: false },
      { id: 4, name: 'Entries', allow_dml: true },
    ],
    roles: ['Alpha'],
  });
  fetchMock.post(
    ALL,
    { status: 201, body: { result: {} } },
    { name: 'create' },
  );
  render(<WritebackTables />, { useRedux: true, useRouter: true });
  expect(
    await screen.findByText('No write-back tables yet.'),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /New table/ }));
  await userEvent.type(
    await screen.findByLabelText('Table name'),
    'Client targets',
  );
  await userEvent.type(screen.getByLabelText('Field 1 name'), 'Client');
  await userEvent.click(screen.getByRole('checkbox', { name: 'Key' }));
  await userEvent.click(screen.getByRole('button', { name: 'Create table' }));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('create')).toHaveLength(1),
  );
  expect(
    JSON.parse(fetchMock.callHistory.calls('create')[0].options.body as string),
  ).toMatchObject({
    name: 'client_targets',
    database_id: 4,
    fields: [{ name: 'client', label: 'Client', type: 'text' }],
    key_fields: ['client'],
    write_roles: [],
  });
});
