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
import {
  CalculationGroupsEditor,
  groupProblem,
  PRESETS,
} from './CalculationGroupsEditor';
import { CalculationGroup, ModelColumn, SemanticModel } from './types';

const fields: ModelColumn[] = [
  { name: 'status', type: 'STRING', label: 'Trades › Status', dataset_id: 1 },
];
const model: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
};
const group: CalculationGroup = {
  id: 'g',
  name: 'Units',
  items: [{ ...PRESETS[2], id: 'i1' }],
  measures: [],
};

test('what a group still needs', () => {
  expect(groupProblem(group)).toBeNull();
  expect(groupProblem({ ...group, name: ' ' })).toMatch(/Name/);
  expect(
    groupProblem({
      ...group,
      items: [{ ...group.items[0], expression: 'SUM(x)' }],
    }),
  ).toMatch(/\[measure\]/);
  expect(
    groupProblem({
      ...group,
      items: [{ id: 'f', name: 'Executed', kind: 'filter', filters: [] }],
    }),
  ).toMatch(/condition/);
  expect(
    groupProblem({
      ...group,
      items: [group.items[0], { ...group.items[0], id: 'i2' }],
    }),
  ).toMatch(/same name/);
});

test('a new group starts with % of total', async () => {
  const onChange = jest.fn();
  render(
    <CalculationGroupsEditor
      model={model}
      fields={fields}
      datasetId={null}
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: /New group/ }));
  const [groups] = onChange.mock.calls[0];
  expect(groups[0].items[0]).toMatchObject({
    name: '% of total',
    kind: 'expression',
    format: '.1%',
  });
});

test('adds a filter item from the menu', async () => {
  const onChange = jest.fn();
  render(
    <CalculationGroupsEditor
      model={{ ...model, calculation_groups: [group] }}
      fields={fields}
      datasetId={null}
      onChange={onChange}
    />,
  );
  expect(screen.getByDisplayValue('[measure] / 100000.0')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /Add item/ }));
  await userEvent.click(await screen.findByText('Filter'));
  const [groups] = onChange.mock.calls[0];
  expect(groups[0].items[1]).toMatchObject({
    kind: 'filter',
    filters: [{ field: 'status', op: '==' }],
  });
});
