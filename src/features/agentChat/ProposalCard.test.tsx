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
import { AgentProposal, AgentQuery } from 'src/features/agentLog/ask';
import ProposalCard from './ProposalCard';

jest.mock('src/utils/navigationUtils', () => ({
  ...jest.requireActual('src/utils/navigationUtils'),
  openInNewTab: jest.fn(),
  navigateTo: jest.fn(),
}));

// eslint-disable-next-line import/first
import { navigateTo, openInNewTab } from 'src/utils/navigationUtils';

const PROPOSAL: AgentProposal = {
  id: 'p-1',
  kind: 'change',
  chart_id: 141,
  dataset_id: 27,
  title: 'Weekly turnover by market segment',
  summary: 'compare with 1 month ago (percentage); period Last year',
  viz_type: 'echarts_timeseries_bar',
  form_data: {
    viz_type: 'echarts_timeseries_bar',
    time_compare: ['1 month ago'],
  },
  query_id: 'q1',
};

const PREVIEW: AgentQuery = {
  id: 'q1',
  tool: 'propose_chart_change',
  arguments: {},
  row_count: 1,
  rows: [
    {
      trade_date: '2026-11-01',
      turnover: 120,
      'turnover % change vs 1 month ago': 20,
    },
  ],
};

afterEach(() => {
  fetchMock.clearHistory().removeRoutes();
  jest.mocked(openInNewTab).mockClear();
  jest.mocked(navigateTo).mockClear();
});

test('shows what changes and the preview numbers', () => {
  render(<ProposalCard proposal={PROPOSAL} preview={PREVIEW} />);
  expect(
    screen.getByText(/Weekly turnover by market segment/),
  ).toBeInTheDocument();
  expect(
    screen.getByText('compare with 1 month ago (percentage)'),
  ).toBeInTheDocument();
  expect(screen.getByText('period Last year')).toBeInTheDocument();
  expect(
    screen.getAllByText('turnover % change vs 1 month ago').length,
  ).toBeGreaterThan(0);
});

test.each([
  ['in_place', /Saved to this chart/],
  ['copy', /Saved as your own copy/],
  ['new', /Saved as a new chart/],
])('saving reports how it was saved (%s)', async (savedAs, message) => {
  fetchMock.post('glob:*/api/v1/agent/proposals/p-1/save', {
    result: { saved_as: savedAs, chart_id: 141, url: '/explore/?slice_id=141' },
  });
  render(<ProposalCard proposal={PROPOSAL} />);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText(message)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Open chart' }));
  expect(openInNewTab).toHaveBeenCalledWith('/explore/?slice_id=141');
});

test('a refused save says why and stays open', async () => {
  fetchMock.post('glob:*/api/v1/agent/proposals/p-1/save', {
    status: 403,
    body: {
      message: "You can't create charts, so this can't be saved as your copy.",
    },
  });
  render(<ProposalCard proposal={PROPOSAL} />);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText(/can't create charts/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
});

test('discarding closes the card', async () => {
  fetchMock.post('glob:*/api/v1/agent/proposals/p-1/discard', { result: {} });
  render(<ProposalCard proposal={PROPOSAL} />);
  await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
  expect(await screen.findByText('Proposal discarded.')).toBeInTheDocument();
});

test('open in editor stores the proposal and opens the chart editor', async () => {
  fetchMock.post('glob:*/api/v1/explore/form_data*', { key: 'k-9' });
  render(<ProposalCard proposal={PROPOSAL} />);
  await userEvent.click(screen.getByRole('button', { name: 'Open in editor' }));
  await waitFor(() =>
    expect(openInNewTab).toHaveBeenCalledWith(
      '/explore/?form_data_key=k-9&slice_id=141',
    ),
  );
  const body = JSON.parse(
    String(fetchMock.callHistory.lastCall()?.options.body),
  );
  expect(body.datasource_id).toBe(27);
  expect(body.chart_id).toBe(141);
  expect(JSON.parse(body.form_data).time_compare).toEqual(['1 month ago']);
});

test('in the chart editor, apply in editor loads the proposal in the same tab', async () => {
  fetchMock.post('glob:*/api/v1/explore/form_data*', { key: 'k-7' });
  render(<ProposalCard proposal={PROPOSAL} inEditor />);
  expect(
    screen.queryByRole('button', { name: 'Open in editor' }),
  ).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Apply in editor' }),
  );
  await waitFor(() =>
    expect(navigateTo).toHaveBeenCalledWith(
      '/explore/?form_data_key=k-7&slice_id=141',
      { assign: true },
    ),
  );
  expect(openInNewTab).not.toHaveBeenCalled();
});
