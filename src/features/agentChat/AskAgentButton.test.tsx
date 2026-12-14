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
import { SupersetClient } from '@superset-ui/core';
import {
  render,
  screen,
  userEvent,
  waitFor,
} from 'spec/helpers/testing-library';
import AskAgentButton from './AskAgentButton';

const AGENT = {
  dashboard: { id: 11, uuid: 'd', title: 'Trading Desk' },
  enabled: true,
  name: 'Trading desk agent',
  instructions: '',
  sample_questions: ['Which segment has the most orders?'],
  datasets: [],
  can_edit: false,
};

const ANSWER = {
  status: 'answered',
  text: 'Cash had the most orders: 66,599.',
  figures: [{ label: 'Cash orders', value: 66599, query_id: 'q1' }],
  chart: { type: 'bar', query_id: 'q1', x: 'segment', y: ['orders'] },
  queries: [
    {
      id: 'q1',
      tool: 'query_dataset',
      arguments: {},
      row_count: 2,
      rows: [
        { segment: 'Cash', orders: 66599 },
        { segment: 'F&O', orders: 46256 },
      ],
    },
  ],
  usage: {
    input_tokens: 1,
    output_tokens: 1,
    model: 'm',
    milliseconds: 1,
    tool_calls: 1,
  },
  error: null,
  conversation_id: 'conv-1',
  message_id: 'msg-1',
};

const stream = (...events: [string, unknown][]) =>
  events
    .map(([type, data]) => `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
    .join('');

const withAgents = { user: { roles: { Gamma: [['can_read', 'Agents']] } } };
const without = { user: { roles: { Gamma: [['can_read', 'Dashboard']] } } };

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  jest.spyOn(SupersetClient, 'getCSRFToken').mockResolvedValue('token');
  fetchMock.get('glob:*/api/v1/dashboard_agent/11', { result: AGENT });
});
afterEach(() => jest.restoreAllMocks());

test('shows nothing without the Agents permission', async () => {
  render(<AskAgentButton dashboardId={11} />, {
    useRedux: true,
    initialState: without,
  });
  await new Promise(r => setTimeout(r, 50));
  expect(screen.queryByTestId('ask-agent-button')).not.toBeInTheDocument();
  expect(fetchMock.callHistory.calls()).toHaveLength(0);
});

test('shows nothing when the dashboard agent is off', async () => {
  fetchMock.removeRoutes();
  fetchMock.get('glob:*/api/v1/dashboard_agent/11', {
    result: { ...AGENT, enabled: false },
  });
  render(<AskAgentButton dashboardId={11} />, {
    useRedux: true,
    initialState: withAgents,
  });
  await waitFor(() => expect(fetchMock.callHistory.calls()).toHaveLength(1));
  expect(screen.queryByTestId('ask-agent-button')).not.toBeInTheDocument();
});

test('asks a sample question, streams and shows the answer as bars, then follows up', async () => {
  fetchMock.post(
    'glob:*/api/v1/agent/ask',
    stream(
      ['step', { type: 'step', text: 'Querying orders by segment' }],
      ['answer', { type: 'answer', answer: ANSWER }],
    ),
  );
  render(<AskAgentButton dashboardId={11} />, {
    useRedux: true,
    initialState: withAgents,
  });
  await userEvent.click(await screen.findByTestId('ask-agent-button'));
  expect(await screen.findByText('Trading desk agent')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Which segment has the most orders?' }),
  );
  expect(await screen.findByText(ANSWER.text)).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Chart' })).toBeInTheDocument();
  expect(screen.getByText('46,256')).toBeInTheDocument();
  expect(screen.queryByText('Answered')).not.toBeInTheDocument();

  await userEvent.type(
    screen.getByRole('textbox', { name: 'Your question' }),
    'And on NSE?',
  );
  await userEvent.click(screen.getAllByRole('button', { name: 'Ask' }).at(-1)!);
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('glob:*/api/v1/agent/ask')).toHaveLength(
      2,
    ),
  );
  const body = JSON.parse(
    String(fetchMock.callHistory.lastCall()?.options.body),
  );
  expect(body).toEqual({
    dashboard_id: 11,
    question: 'And on NSE?',
    conversation_id: 'conv-1',
  });
});

test('rates an answer, with a note when it was not helpful', async () => {
  fetchMock.post(
    'glob:*/api/v1/agent/ask',
    stream(['answer', { type: 'answer', answer: ANSWER }]),
  );
  fetchMock.put('glob:*/api/v1/agent/messages/msg-1/feedback', {
    result: { feedback: -1, note: null },
  });
  render(<AskAgentButton dashboardId={11} />, {
    useRedux: true,
    initialState: withAgents,
  });
  await userEvent.click(await screen.findByTestId('ask-agent-button'));
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Which segment has the most orders?',
    }),
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Not helpful' }),
  );
  expect(await screen.findByText('Thanks')).toBeInTheDocument();
  await userEvent.type(
    screen.getByRole('textbox', { name: 'What was wrong?' }),
    'Wrong segment',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() =>
    expect(
      fetchMock.callHistory.calls(
        'glob:*/api/v1/agent/messages/msg-1/feedback',
      ),
    ).toHaveLength(2),
  );
  const last = JSON.parse(
    String(fetchMock.callHistory.lastCall()?.options.body),
  );
  expect(last).toEqual({ helpful: false, note: 'Wrong segment' });
});

test('in the chart editor, asks about the open chart and offers to apply proposals there', async () => {
  fetchMock.get('glob:*/api/v1/agent/chart/141', {
    result: {
      available: true,
      reason: null,
      sample_questions: ['Add month-on-month change'],
    },
  });
  fetchMock.post(
    'glob:*/api/v1/agent/ask',
    stream([
      'answer',
      {
        type: 'answer',
        answer: {
          ...ANSWER,
          text: 'This adds the change against a month earlier.',
          proposals: [
            {
              id: 'p-1',
              kind: 'change',
              chart_id: 141,
              dataset_id: 27,
              title: 'Weekly turnover',
              summary: 'compare with 1 month ago (percentage)',
              viz_type: 'echarts_timeseries_line',
              form_data: {},
              query_id: 'q1',
            },
          ],
        },
      },
    ]),
  );
  render(<AskAgentButton chartId={141} />, {
    useRedux: true,
    initialState: withAgents,
  });
  await userEvent.click(await screen.findByTestId('ask-agent-button'));
  expect(screen.getByText('Chart assistant')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Add month-on-month change' }),
  );
  expect(
    await screen.findByRole('button', { name: 'Apply in editor' }),
  ).toBeInTheDocument();
  const body = JSON.parse(
    String(
      fetchMock.callHistory.lastCall('glob:*/api/v1/agent/ask')?.options.body,
    ),
  );
  expect(body).toEqual({
    chart_id: 141,
    question: 'Add month-on-month change',
  });
  expect(
    fetchMock.callHistory.calls('glob:*/api/v1/dashboard_agent/*'),
  ).toHaveLength(0);
});

test('in the chart editor, shows nothing when the chart is not ready for AI', async () => {
  fetchMock.get('glob:*/api/v1/agent/chart/142', {
    result: {
      available: false,
      reason: "This chart's data isn't approved for AI.",
      sample_questions: [],
    },
  });
  render(<AskAgentButton chartId={142} />, {
    useRedux: true,
    initialState: withAgents,
  });
  await waitFor(() => expect(fetchMock.callHistory.calls()).toHaveLength(1));
  expect(screen.queryByTestId('ask-agent-button')).not.toBeInTheDocument();
});

test('on the Ask reports page, asks across reports and links what it found', async () => {
  fetchMock.get('glob:*/api/v1/agent/reports', {
    result: {
      available: true,
      reason: null,
      sample_questions: ['Which report shows turnover by segment?'],
    },
  });
  fetchMock.post(
    'glob:*/api/v1/agent/ask',
    stream([
      'answer',
      {
        type: 'answer',
        answer: {
          ...ANSWER,
          reports: [
            {
              kind: 'dashboard',
              id: 11,
              title: 'Trading Desk',
              url: '/superset/dashboard/trading-desk/',
            },
            {
              kind: 'chart',
              id: 141,
              title: 'Weekly turnover by market segment',
              url: '/explore/?slice_id=141',
              ai_ready: true,
              answered_from: true,
            },
          ],
        },
      },
    ]),
  );
  render(<AskAgentButton reports />, {
    useRedux: true,
    initialState: withAgents,
  });
  expect(await screen.findByTestId('ask-reports')).toBeInTheDocument();
  expect(screen.queryByTestId('ask-agent-button')).not.toBeInTheDocument();
  expect(
    screen.getByText('Online · answers from every report you can see'),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', {
      name: 'Which report shows turnover by segment?',
    }),
  );
  const found = await screen.findByRole('navigation', {
    name: 'Reports found',
  });
  expect(found).toHaveTextContent('Trading Desk');
  expect(
    screen.getByRole('link', { name: /Weekly turnover by market segment/ }),
  ).toHaveAttribute('href', '/explore/?slice_id=141');
  expect(found).toHaveTextContent('Answered from this chart');
  const body = JSON.parse(
    String(
      fetchMock.callHistory.lastCall('glob:*/api/v1/agent/ask')?.options.body,
    ),
  );
  expect(body).toEqual({ question: 'Which report shows turnover by segment?' });
  expect(
    fetchMock.callHistory.calls('glob:*/api/v1/dashboard_agent/*'),
  ).toHaveLength(0);
});

test('on the Ask reports page, says why it cannot answer', async () => {
  fetchMock.get('glob:*/api/v1/agent/reports', {
    result: {
      available: false,
      reason: 'None of the data you can see is approved for AI yet.',
      sample_questions: [],
    },
  });
  render(<AskAgentButton reports />, {
    useRedux: true,
    initialState: withAgents,
  });
  expect(
    await screen.findByText(
      'None of the data you can see is approved for AI yet.',
    ),
  ).toBeInTheDocument();
  expect(screen.queryByTestId('ask-reports')).not.toBeInTheDocument();
});

test('on the Ask reports page, says so without the Agents permission', async () => {
  render(<AskAgentButton reports />, {
    useRedux: true,
    initialState: without,
  });
  expect(
    await screen.findByText('You don’t have access to Ask AI.'),
  ).toBeInTheDocument();
  expect(fetchMock.callHistory.calls()).toHaveLength(0);
});

test('on the Ask reports page, a dataset link pins the questions to that dataset', async () => {
  window.history.pushState({}, '', '/ask/?dataset=40');
  fetchMock.get('glob:*/api/v1/agent/reports', {
    result: { available: true, reason: null, sample_questions: [] },
  });
  fetchMock.get('glob:*/api/v1/agent/datasets', {
    result: [
      { id: 27, name: 'cm_trades', description: '' },
      { id: 40, name: 'c360_clients', description: '' },
    ],
  });
  fetchMock.post(
    'glob:*/api/v1/agent/ask',
    stream(['answer', { type: 'answer', answer: ANSWER }]),
  );
  render(<AskAgentButton reports />, {
    useRedux: true,
    initialState: withAgents,
  });
  expect(
    await screen.findByText(
      'Online · answers from c360_clients only, with your access',
    ),
  ).toBeInTheDocument();
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Your question' }),
    'How many clients?',
  );
  await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
  await waitFor(() =>
    expect(fetchMock.callHistory.calls('glob:*/api/v1/agent/ask')).toHaveLength(
      1,
    ),
  );
  const body = JSON.parse(
    String(
      fetchMock.callHistory.lastCall('glob:*/api/v1/agent/ask')?.options.body,
    ),
  );
  expect(body).toEqual({ dataset_id: 40, question: 'How many clients?' });

  // Back to every report: a new conversation, without the dataset.
  await userEvent.click(screen.getByRole('combobox', { name: 'Ask about' }));
  await userEvent.click(await screen.findByText('All reports you can see'));
  expect(
    await screen.findByText('Online · answers from every report you can see'),
  ).toBeInTheDocument();
  expect(screen.queryByText('How many clients?')).not.toBeInTheDocument();
  window.history.pushState({}, '', '/');
});

test('on a dashboard, offers a summary first unless the author already does', async () => {
  render(<AskAgentButton dashboardId={11} />, {
    useRedux: true,
    initialState: withAgents,
  });
  await userEvent.click(await screen.findByTestId('ask-agent-button'));
  const suggestions = screen
    .getAllByRole('button')
    .map(b => b.getAttribute('aria-label'))
    .filter(Boolean);
  expect(suggestions).toEqual(
    expect.arrayContaining([
      'Summarize this dashboard',
      'Which segment has the most orders?',
    ]),
  );
  expect(suggestions.indexOf('Summarize this dashboard')).toBeLessThan(
    suggestions.indexOf('Which segment has the most orders?'),
  );
});
