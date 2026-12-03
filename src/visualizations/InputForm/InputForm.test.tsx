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
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import InputFormChartPlugin from '.';
import InputForm, { show } from './InputForm';

const FORM = 'glob:*/api/v1/writeback/dataset/9';
const ENTRIES = 'glob:*/api/v1/writeback/t1/entries';
const form = {
  id: 't1',
  label: 'Targets',
  fields: [
    {
      name: 'client',
      label: 'Client',
      type: 'text',
      required: true,
      options: [],
    },
    {
      name: 'target',
      label: 'Target',
      type: 'number',
      required: false,
      options: [],
    },
  ],
  key_fields: ['client'],
  can_write: true,
};
const props = {
  width: 800,
  height: 400,
  datasetId: 9,
  rows: [
    { client: 'Banyan', target: 100, entered_by: 'ana' },
    { client: 'Saffron', target: 70, entered_by: 'ana' },
  ],
};

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('saves an entry, which replaces the one with the same key', async () => {
  fetchMock.get(FORM, { result: form });
  fetchMock.post(ENTRIES, {
    status: 201,
    body: {
      result: {
        entry_id: 'x',
        client: 'Banyan',
        target: 250,
        entered_by: 'ben',
      },
    },
  });
  render(<InputForm {...props} />);
  await userEvent.type(await screen.findByLabelText('Client'), 'Banyan');
  await userEvent.type(screen.getByLabelText('Target'), '250');
  await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));
  expect(await screen.findByText('250')).toBeInTheDocument();
  expect(screen.queryByText('100')).not.toBeInTheDocument();
  expect(screen.getByText('70')).toBeInTheDocument();
  expect(
    JSON.parse(fetchMock.callHistory.lastCall(ENTRIES)?.options.body as string),
  ).toEqual({ values: { client: 'Banyan', target: '250' } });
});

test('keeps what was typed and says why when it is refused', async () => {
  fetchMock.get(FORM, { result: form });
  fetchMock.post(ENTRIES, {
    status: 422,
    body: { message: 'Client is required' },
  });
  render(<InputForm {...props} />);
  await userEvent.type(await screen.findByLabelText('Target'), '5');
  await userEvent.click(screen.getByRole('button', { name: 'Save entry' }));
  expect(await screen.findByText('Client is required')).toBeInTheDocument();
  expect(screen.getByLabelText('Target')).toHaveValue(5);
});

test('readers see the entries without a form', async () => {
  fetchMock.get(FORM, { result: { ...form, can_write: false } });
  render(<InputForm {...props} />);
  expect(await screen.findByText(/but not add to them/)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByText('Banyan')).toBeInTheDocument();
});

test('the form shows when there are no entries yet', async () => {
  expect(new InputFormChartPlugin().metadata.enableNoResults).toBe(false);
  fetchMock.get(FORM, { result: form });
  render(<InputForm {...props} rows={[]} />);
  expect(await screen.findByLabelText('Client')).toBeInTheDocument();
});

test('values are shown by their type', () => {
  expect(show(200000000000, 'number')).toBe('200000000000');
  expect(show(Date.UTC(2026, 11, 31), 'date')).toBe('2026-12-31');
  expect(show('2026-12-31 00:00:00', 'date')).toBe('2026-12-31');
  expect(show('2026-12-03 10:59:03.46', 'time')).toBe(
    show(Date.UTC(2026, 11, 3, 10, 59, 3), 'time'),
  );
  expect(show(0, 'boolean')).toBe('No');
  expect(show(null, 'date')).toBe('');
});
