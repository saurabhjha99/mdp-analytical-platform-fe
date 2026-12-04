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
import fetchMock from 'fetch-mock';
import {
  render,
  screen,
  selectOption,
  userEvent,
} from 'spec/helpers/testing-library';
import RuleBuilder from './RuleBuilder';
import { emptyCondition, isComplete, Rule } from './ruleApi';

let latest: Rule;

function Harness() {
  const [rule, setRule] = useState<Rule>({
    match: 'all',
    conditions: [emptyCondition()],
  });
  latest = rule;
  return <RuleBuilder rule={rule} datasetId={5} onChange={setRule} />;
}

beforeEach(() => {
  fetchMock.clearHistory().removeRoutes();
  fetchMock.get('glob:*/api/v1/dataset/5*', {
    result: {
      columns: [
        { column_name: 'region' },
        { column_name: 'margin', expression: 'a - b' },
      ],
    },
  });
});

/** ``selectOption`` only looks in the first dropdown opened. */
async function choose(option: string, select: string) {
  await userEvent.click(screen.getByRole('combobox', { name: select }));
  await userEvent.click(await screen.findByTitle(option));
}

test('asks for a dataset first', () => {
  render(
    <RuleBuilder
      rule={{ match: 'all', conditions: [emptyCondition()] }}
      onChange={jest.fn()}
    />,
  );
  expect(screen.getByText('Choose a dataset first.')).toBeInTheDocument();
});

test('builds a fixed value condition', async () => {
  render(<Harness />);
  expect(isComplete(latest)).toBe(false);
  await selectOption('region', 'Column');
  await userEvent.type(screen.getByLabelText('Value'), 'North');
  expect(latest.conditions[0]).toMatchObject({
    column: 'region',
    operator: 'eq',
    source: 'value',
    values: ['North'],
  });
  expect(isComplete(latest)).toBe(true);
});

test('switches to an operator the user attribute supports', async () => {
  render(<Harness />);
  await selectOption('region', 'Column');
  await choose('about the user', 'Compare with');
  expect(latest.conditions[0]).toMatchObject({
    attribute: 'username',
    operator: 'eq',
  });
  await choose('Roles', 'User attribute');
  expect(latest.conditions[0]).toMatchObject({
    attribute: 'roles',
    operator: 'in',
  });
});

test('a mapping needs its dataset and both columns', () => {
  const condition = {
    ...emptyCondition(),
    column: 'region',
    operator: 'in' as const,
    source: 'mapping' as const,
    attribute: 'username' as const,
  };
  const rule = (mapping: object): Rule => ({
    match: 'all',
    conditions: [{ ...condition, mapping }],
  });
  expect(isComplete(rule({ dataset_id: 2, user_column: 'who' }))).toBe(false);
  expect(
    isComplete(
      rule({ dataset_id: 2, user_column: 'who', value_column: 'region' }),
    ),
  ).toBe(true);
});
