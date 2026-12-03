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
import SettingsGroupPanel from './SettingsGroupPanel';
import { SettingsGroup } from './api';

const ai: SettingsGroup = {
  id: 'ai',
  label: 'AI',
  description: 'Text written by a language model',
  settings: [
    {
      key: 'MDP_AI_ENABLED',
      label: 'Use a language model',
      kind: 'bool',
      help: '',
      restart: false,
      choices: [],
      changed: false,
      value: false,
    },
    {
      key: 'MDP_AI_PROVIDER',
      label: 'Provider',
      kind: 'select',
      help: '',
      restart: false,
      choices: ['anthropic', 'openai_compatible'],
      changed: false,
      value: 'anthropic',
    },
  ],
};

afterEach(() => fetchMock.clearHistory().removeRoutes());

test('tests the AI provider with the saved settings', async () => {
  fetchMock.post('glob:*/api/v1/admin_settings/test_ai', {
    message: 'claude-opus-5-5 answered: The connection works.',
  });
  render(<SettingsGroupPanel group={ai} onSaved={jest.fn()} />, {
    useRedux: true,
  });
  await userEvent.click(
    screen.getByRole('button', { name: 'Send a test request' }),
  );
  expect(
    fetchMock.callHistory.called('glob:*/api/v1/admin_settings/test_ai'),
  ).toBe(true);
});

test('asks to save before testing', async () => {
  render(<SettingsGroupPanel group={ai} onSaved={jest.fn()} />, {
    useRedux: true,
  });
  await userEvent.click(
    screen.getByRole('switch', { name: 'Use a language model' }),
  );
  expect(
    screen.getByRole('button', { name: 'Send a test request' }),
  ).toBeDisabled();
});

test('other groups have no AI test', () => {
  render(
    <SettingsGroupPanel group={{ ...ai, id: 'email' }} onSaved={jest.fn()} />,
    { useRedux: true },
  );
  expect(
    screen.queryByRole('button', { name: 'Send a test request' }),
  ).not.toBeInTheDocument();
});
