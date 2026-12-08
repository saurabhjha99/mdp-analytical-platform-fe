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
import AgentLog, { seconds } from '.';
import { AgentLog as Log } from 'src/features/agentLog/api';

const LOG: Log = {
  days: 7,
  summary: {
    questions: 4,
    answered: 3,
    cannot_answer: 1,
    clarifications: 0,
    failed: 0,
    input_tokens: 12000,
    output_tokens: 800,
    median_ms: 4200,
    cost: null,
    people: 2,
    helpful: 1,
    not_helpful: 0,
  },
  today: { tokens: 3000, limit: 5000000 },
  messages: [
    {
      uuid: 'm1',
      feedback: -1,
      feedback_note: 'Wrong segment.',
      question: 'Which segment had the most orders?',
      status: 'answered',
      text: 'Cash had the most orders: 66599.',
      created_on: '2026-12-07T23:50:00',
      user: 'admin',
      user_id: 1,
      dashboard_id: 11,
      dashboard: 'Trading Desk Overview',
      conversation_id: 'c1',
      error: null,
      model: 'claude-opus-5-5',
      input_tokens: 3000,
      output_tokens: 200,
      cost: null,
      milliseconds: 4200,
      tool_calls: 1,
      answer: {
        figures: [{ label: 'Cash orders', value: 66599, query_id: 'q1' }],
      },
    },
  ],
};

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  fetchMock.get('glob:*/api/v1/agent_log/?*', { result: LOG });
  fetchMock.get('glob:*/api/v1/agent_log/m1', {
    result: {
      ...LOG.messages[0],
      steps: [
        {
          tool: 'query_dataset',
          arguments: { request: { metrics: ['orders'], columns: ['segment'] } },
          ok: true,
          error: null,
          rows: 2,
          milliseconds: 180,
        },
        {
          tool: 'get_chart_data',
          arguments: { request: { identifier: 148 } },
          ok: false,
          error: 'Only charts on this dashboard are available.',
          rows: 0,
          milliseconds: 1,
        },
      ],
    },
  });
});

test('shows totals and the questions', async () => {
  render(<AgentLog />, { useRedux: true, useRouter: true });
  expect(await screen.findByText('75%')).toBeInTheDocument();
  expect(screen.getByText('12,800')).toBeInTheDocument();
  expect(
    screen.getByText('Set token prices in Admin console > AI'),
  ).toBeInTheDocument();
  expect(screen.getByText('Trading Desk Overview')).toBeInTheDocument();
  expect(screen.getAllByText('Answered').length).toBeGreaterThan(0);
});

test('opens a question with each step', async () => {
  render(<AgentLog />, { useRedux: true, useRouter: true });
  await userEvent.click(
    await screen.findByText('Which segment had the most orders?'),
  );
  expect(await screen.findByText('2 rows')).toBeInTheDocument();
  expect(
    screen.getByText('Only charts on this dashboard are available.'),
  ).toBeInTheDocument();
  expect(screen.getByText('Cash orders: 66599 (q1)')).toBeInTheDocument();
});

test('filters by outcome', async () => {
  render(<AgentLog />, { useRedux: true, useRouter: true });
  await screen.findByText('75%');
  await userEvent.click(screen.getByRole('combobox', { name: 'Outcome' }));
  await userEvent.click(await screen.findByTitle('Failed'));
  await waitFor(() =>
    expect(
      fetchMock.callHistory
        .calls()
        .some(c => String(c.url).includes('status=failed')),
    ).toBe(true),
  );
});

test('formats seconds', () => {
  expect(seconds(4249)).toBe('4.2 s');
  expect(seconds(null)).toBe('—');
});

test('shows ratings and filters by them', async () => {
  render(<AgentLog />, { useRedux: true, useRouter: true });
  expect(await screen.findByText('Wrong segment.')).toBeInTheDocument();
  expect(screen.getByText('Rated helpful')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('combobox', { name: 'Rating' }));
  await userEvent.click(await screen.findByTitle('Not helpful'));
  await waitFor(() =>
    expect(
      fetchMock.callHistory
        .calls()
        .some(c => String(c.url).includes('feedback=down')),
    ).toBe(true),
  );
});
