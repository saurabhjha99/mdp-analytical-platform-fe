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
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import { AgentStep } from 'src/features/agentLog/ask';
import ToolSteps from './ToolSteps';

const QUERY: AgentStep = {
  id: 'c1',
  text: 'Querying turnover by segment',
  tool: 'query_dataset',
  arguments: { metrics: ['turnover'], columns: ['segment'] },
  status: 'running',
};

test('shows each tool call live while the agent works', () => {
  render(<ToolSteps steps={[QUERY]} done={false} />);
  expect(screen.getByText('Query dataset')).toBeInTheDocument();
  expect(screen.getByText('Querying turnover by segment')).toBeInTheDocument();
  expect(screen.getByText('Running')).toBeInTheDocument();
});

test('a refused call says why when opened', async () => {
  const refused: AgentStep = {
    ...QUERY,
    status: 'failed',
    error: 'Not a column agents may use: client_name.',
  };
  render(<ToolSteps steps={[refused]} done={false} />);
  expect(screen.getByText('Refused')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Querying/ }));
  expect(screen.getByText('Why')).toBeInTheDocument();
  expect(
    screen.getByText('Not a column agents may use: client_name.'),
  ).toBeInTheDocument();
  expect(screen.getByText('Metrics')).toBeInTheDocument();
});

test('notes without a tool are left out once the answer is in', () => {
  const note: AgentStep = {
    text: 'Checking the figures again',
    status: 'note',
  };
  const { container } = render(<ToolSteps steps={[note]} done />);
  expect(container).toBeEmptyDOMElement();
});
