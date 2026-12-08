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
import { useState } from 'react';
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import { agentChange, DashboardAgent } from 'src/features/dashboardAgent/api';
import AgentSection from './AgentSection';

const AGENT: DashboardAgent = {
  dashboard: { id: 11, uuid: 'd', title: 'Trading Desk' },
  enabled: false,
  name: 'Ask this dashboard',
  instructions: '',
  sample_questions: [],
  datasets: [
    { id: 27, uuid: 'a', name: 'cm_trades', approved: true },
    { id: 28, uuid: 'b', name: 'stock_prices', approved: false },
  ],
  can_edit: true,
};

function Harness({
  start,
  onLatest,
}: {
  start: DashboardAgent;
  onLatest: (a: DashboardAgent) => void;
}) {
  const [agent, setAgent] = useState(start);
  return (
    <AgentSection
      agent={agent}
      onChange={next => {
        setAgent(next);
        onLatest(next);
      }}
    />
  );
}

test('shows which datasets are approved and edits the settings', async () => {
  let latest = AGENT;
  render(<Harness start={AGENT} onLatest={a => (latest = a)} />);
  expect(screen.getByText('cm_trades: approved for AI')).toBeInTheDocument();
  expect(screen.getByText('stock_prices: not approved')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('switch', { name: 'Viewers can ask this dashboard' }),
  );
  await userEvent.clear(screen.getByRole('textbox', { name: 'Agent name' }));
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Agent name' }),
    'Desk agent',
  );
  await userEvent.type(
    screen.getByRole('textbox', { name: 'Instructions for the agent' }),
    'Amounts in rupees.',
  );
  expect(agentChange(AGENT, latest)).toEqual({
    enabled: true,
    name: 'Desk agent',
    instructions: 'Amounts in rupees.',
  });
});

test('cannot be switched on without an approved dataset', () => {
  render(
    <AgentSection
      agent={{
        ...AGENT,
        datasets: [
          { id: 28, uuid: 'b', name: 'stock_prices', approved: false },
        ],
      }}
      onChange={() => {}}
    />,
  );
  expect(
    screen.getByRole('switch', { name: 'Viewers can ask this dashboard' }),
  ).toBeDisabled();
  expect(
    screen.getByText('No dataset on this dashboard is approved for AI yet.'),
  ).toBeInTheDocument();
});

test('agentChange sends only what changed', () => {
  expect(agentChange(AGENT, AGENT)).toEqual({});
  expect(
    agentChange(AGENT, { ...AGENT, sample_questions: ['Orders by segment?'] }),
  ).toEqual({ sample_questions: ['Orders by segment?'] });
});
