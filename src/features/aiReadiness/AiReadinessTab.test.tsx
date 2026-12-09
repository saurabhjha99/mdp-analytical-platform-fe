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
  within,
} from 'spec/helpers/testing-library';
import AiReadinessTab from './AiReadinessTab';
import { AiReadiness, describeQuery } from './api';

jest.mock('src/utils/navigationUtils', () => ({
  ...jest.requireActual('src/utils/navigationUtils'),
  openInNewTab: jest.fn(),
}));

// eslint-disable-next-line import/first
import { openInNewTab } from 'src/utils/navigationUtils';

const UUID = 'a070e389-af34-5d2b-be79-815543ecdccd';
const BASE = `glob:*/api/v1/ai_readiness/${UUID}`;

const readiness = (overrides: Partial<AiReadiness> = {}): AiReadiness => ({
  dataset: { id: 27, uuid: UUID, name: 'cm_trades', description: '' },
  approved: false,
  instructions: '',
  fields: [
    {
      kind: 'column',
      name: 'segment',
      label: 'Segment',
      description: '',
      ai_description: '',
      synonyms: [],
      hidden: false,
      personal_data: false,
    },
    {
      kind: 'column',
      name: 'client_name',
      label: 'Client',
      description: '',
      ai_description: '',
      synonyms: [],
      hidden: true,
      personal_data: true,
    },
    {
      kind: 'metric',
      name: 'orders',
      label: 'Orders',
      description: '',
      ai_description: '',
      synonyms: [],
      hidden: false,
      personal_data: false,
    },
    {
      kind: 'metric',
      name: 'turnover',
      label: 'Turnover',
      description: 'Executed value',
      ai_description: '',
      synonyms: ['traded value'],
      hidden: false,
      personal_data: false,
    },
  ],
  verified_answers: [],
  ready: true,
  problems: [
    {
      code: 'metrics_without_description',
      message: 'Describe these metrics so agents pick the right one.',
      blocking: false,
      names: ['orders'],
    },
  ],
  changed_by: null,
  changed_on: null,
  ...overrides,
});

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  fetchMock.get('glob:*/api/v1/dataset/27?q=*', { result: { uuid: UUID } });
  fetchMock.get(BASE, { result: readiness() });
});

const renderTab = async () => {
  render(<AiReadinessTab datasetId={27} />, { useRedux: true });
  await screen.findByText('Approved for AI');
};

const lastBody = (method: string, url: string) => {
  const calls = fetchMock.callHistory.calls(url, { method });
  return JSON.parse(String(calls[calls.length - 1].options.body));
};

test('shows fields, advice and personal data as always hidden', async () => {
  await renderTab();
  expect(screen.queryByText('Not ready')).not.toBeInTheDocument();
  expect(screen.getByText('Ready')).toBeInTheDocument();
  expect(
    screen.getByText(/Describe these metrics so agents pick the right one\./),
  ).toHaveTextContent('Orders');
  expect(screen.getByText('Personal data')).toBeInTheDocument();
  expect(
    screen.queryByRole('checkbox', { name: 'Hide Client from AI' }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save AI settings' }),
  ).toBeDisabled();
});

test('saves only what changed', async () => {
  fetchMock.put(BASE, { result: readiness({ approved: true }) });
  await renderTab();
  await userEvent.click(
    screen.getByRole('switch', { name: 'Approved for AI' }),
  );
  await userEvent.type(
    screen.getByRole('textbox', { name: 'AI description of Orders' }),
    'Orders placed',
  );
  await userEvent.click(
    screen.getByRole('checkbox', { name: 'Hide Segment from AI' }),
  );
  await userEvent.click(
    screen.getByRole('button', { name: 'Save AI settings' }),
  );
  await waitFor(() =>
    expect(fetchMock.callHistory.calls(BASE, { method: 'PUT' })).toHaveLength(
      1,
    ),
  );
  expect(lastBody('PUT', BASE)).toEqual({
    approved: true,
    instructions: '',
    fields: [
      { kind: 'column', name: 'segment', hidden: true },
      { kind: 'metric', name: 'orders', ai_description: 'Orders placed' },
    ],
  });
});

test('draft with AI fills only empty fields and marks them', async () => {
  fetchMock.post(`${BASE}/draft`, {
    result: [
      {
        kind: 'metric',
        name: 'orders',
        description: 'Number of orders placed.',
        synonyms: ['trades'],
      },
      {
        kind: 'metric',
        name: 'turnover',
        description: 'Should not replace the existing one.',
        synonyms: ['volume'],
      },
    ],
  });
  await renderTab();
  await userEvent.click(screen.getByRole('button', { name: 'Draft with AI' }));
  expect(
    await screen.findByDisplayValue('Number of orders placed.'),
  ).toBeInTheDocument();
  expect(screen.getAllByText('Suggested by AI')).toHaveLength(1);
  expect(
    screen.getByRole('textbox', { name: 'AI description of Turnover' }),
  ).toHaveValue('');
  expect(screen.queryByText('volume')).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save AI settings' }),
  ).toBeEnabled();
});

test('adds a verified answer with a structured query', async () => {
  fetchMock.post(`${BASE}/verified_answers`, {
    result: { uuid: 'x', question: 'q', query: { metrics: [] }, note: '' },
  });
  await renderTab();
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Question' }),
    'Orders by segment',
  );
  const metrics = screen.getByRole('combobox', { name: 'Metrics' });
  await userEvent.click(metrics);
  await userEvent.click(
    within(await screen.findByRole('listbox')).getByText('Orders'),
  );
  const groupBy = screen.getByRole('combobox', { name: 'Group by' });
  await userEvent.click(groupBy);
  const options = await screen.findAllByRole('listbox');
  await userEvent.click(
    within(options[options.length - 1]).getByText('Segment'),
  );
  expect(
    within(options[options.length - 1]).queryByText('Client'),
  ).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Add verified answer' }),
  );
  await waitFor(() =>
    expect(
      fetchMock.callHistory.calls(`${BASE}/verified_answers`, {
        method: 'POST',
      }),
    ).toHaveLength(1),
  );
  expect(lastBody('POST', `${BASE}/verified_answers`)).toEqual({
    question: 'Orders by segment',
    note: '',
    query: {
      metrics: ['orders'],
      columns: ['segment'],
      order_by: ['orders'],
      order_desc: true,
    },
  });
});

test('shows why the settings could not load', async () => {
  fetchMock.removeRoutes();
  fetchMock.get('glob:*/api/v1/dataset/27?q=*', { result: { uuid: UUID } });
  fetchMock.get(BASE, { status: 403, body: { message: 'Forbidden' } });
  render(<AiReadinessTab datasetId={27} />, { useRedux: true });
  expect(await screen.findByText('Forbidden')).toBeInTheDocument();
});

test('describes a verified query in words', () => {
  expect(
    describeQuery(
      {
        metrics: ['orders'],
        columns: ['segment'],
        filters: [{ col: 'exchange', op: '==', val: 'NSE' }],
        row_limit: 5,
      },
      { orders: 'Orders', segment: 'Segment', exchange: 'Exchange' },
    ),
  ).toBe('Orders by Segment, where Exchange == NSE, top 5');
});

test('an approved dataset links to asking about it', async () => {
  fetchMock.removeRoutes();
  fetchMock.get('glob:*/api/v1/dataset/27?q=*', { result: { uuid: UUID } });
  fetchMock.get(BASE, { result: readiness({ approved: true }) });
  await renderTab();
  await userEvent.click(
    screen.getByRole('button', { name: 'Ask about this dataset' }),
  );
  expect(openInNewTab).toHaveBeenCalledWith('/ask/?dataset=27');
});

test('a dataset not approved has no link to ask about it', async () => {
  await renderTab();
  expect(
    screen.queryByRole('button', { name: 'Ask about this dataset' }),
  ).not.toBeInTheDocument();
});
