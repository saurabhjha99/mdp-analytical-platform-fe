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
import { SupersetClient } from '@superset-ui/core';
import { parseEvents } from 'src/features/agentLog/ask';
import AgentAsk from './Ask';

jest.mock('src/features/agentLog/ask', () => ({
  ...jest.requireActual('src/features/agentLog/ask'),
  searchDashboards: jest.fn(async () => ({
    data: [{ label: 'Trading Desk Overview', value: 11 }],
    totalCount: 1,
  })),
}));

const ANSWER = {
  status: 'answered',
  text: 'Cash had the most orders: 66599.',
  figures: [{ label: 'Cash orders', value: 66599, query_id: 'q1' }],
  chart: { type: 'bar', query_id: 'q1', x: 'segment', y: ['orders'] },
  queries: [
    {
      id: 'q1',
      tool: 'query_dataset',
      arguments: { request: { metrics: ['orders'], columns: ['segment'] } },
      row_count: 2,
      rows: [
        { segment: 'Cash', orders: 66599 },
        { segment: 'F&O', orders: 46256 },
      ],
    },
  ],
  usage: {
    input_tokens: 2000,
    output_tokens: 100,
    model: 'm',
    milliseconds: 1500,
    tool_calls: 1,
  },
  error: null,
  conversation_id: 'conv-1',
};

const stream = (...events: [string, unknown][]) =>
  events
    .map(([type, data]) => `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
    .join('');

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  jest.spyOn(SupersetClient, 'getCSRFToken').mockResolvedValue('token');
});

afterEach(() => jest.restoreAllMocks());

test('parses server-sent events across chunks', () => {
  const text = stream(['step', { type: 'step', text: 'Querying orders' }]);
  const first = parseEvents(text.slice(0, 20));
  expect(first.events).toEqual([]);
  const all = parseEvents(text);
  expect(all.events).toEqual([
    { type: 'step', data: { type: 'step', text: 'Querying orders' } },
  ]);
  expect(all.rest).toBe('');
});

const choose = async () => {
  render(<AgentAsk />, { useRedux: true, useRouter: true });
  const combobox = screen.getByRole('combobox', { name: 'Dashboard' });
  await waitFor(() => userEvent.click(combobox));
  await userEvent.type(combobox, 'Trad', { delay: 10 });
  await userEvent.click(await screen.findByTitle('Trading Desk Overview'));
};

test('streams the steps and shows the answer, then asks follow-ups in the same conversation', async () => {
  fetchMock.post(
    'glob:*/api/v1/agent/ask',
    stream(
      [
        'step',
        {
          type: 'step',
          id: 'c1',
          text: 'Querying orders by segment',
          tool: 'query_dataset',
          arguments: { metrics: ['orders'], columns: ['segment'] },
        },
      ],
      [
        'tool_done',
        { type: 'tool_done', id: 'c1', ok: true, rows: 2, milliseconds: 420 },
      ],
      ['answer', { type: 'answer', answer: ANSWER }],
    ),
  );
  await choose();
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Question' }),
    'Which segment had the most orders?',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByText(ANSWER.text)).toBeInTheDocument();
  // The tool calls fold into one line under a finished answer.
  await userEvent.click(screen.getByRole('button', { name: /Used 1 tool/ }));
  expect(screen.getByText('Querying orders by segment')).toBeInTheDocument();
  expect(screen.getByText('2 rows · 0.42s')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: /Querying orders by segment/ }),
  );
  expect(screen.getByText('Group by')).toBeInTheDocument();
  expect(screen.getByText('segment')).toBeInTheDocument();
  expect(screen.getByText('Cash orders: 66,599 (q1)')).toBeInTheDocument();
  expect(screen.getByText('F&O')).toBeInTheDocument();
  const first = JSON.parse(
    String(fetchMock.callHistory.lastCall()?.options.body),
  );
  expect(first).toEqual({
    dashboard_id: 11,
    question: 'Which segment had the most orders?',
  });

  await userEvent.type(
    screen.getByRole('textbox', { name: 'Question' }),
    'And on NSE?',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('glob:*/api/v1/agent/ask')).toHaveLength(
      2,
    ),
  );
  const second = JSON.parse(
    String(fetchMock.callHistory.lastCall()?.options.body),
  );
  expect(second.conversation_id).toBe('conv-1');
});

test('shows why a question was refused', async () => {
  fetchMock.post('glob:*/api/v1/agent/ask', {
    status: 429,
    body: { message: "You've reached today's limit for agent questions." },
  });
  await choose();
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Question' }),
    'Orders?',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(
    await screen.findByText(
      "You've reached today's limit for agent questions.",
    ),
  ).toBeInTheDocument();
});
