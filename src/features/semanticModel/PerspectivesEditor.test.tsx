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
import { PerspectivesEditor } from './PerspectivesEditor';
import { ModelColumn, SemanticModel } from './types';

const fields: ModelColumn[] = [
  { name: 'symbol', type: 'STRING', label: 'Trades › Symbol', dataset_id: 1 },
  { name: 'qty', type: 'INTEGER', label: 'Trades › Qty', dataset_id: 1 },
  {
    name: 'date__is_mtd',
    type: 'INTEGER',
    label: 'Date › Month to date',
    dataset_id: 1,
  },
];
const model: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
};

test('adds a perspective with related measures', async () => {
  const onChange = jest.fn();
  render(
    <PerspectivesEditor model={model} fields={fields} onChange={onChange} />,
  );
  await userEvent.click(
    screen.getByRole('button', { name: /New perspective/ }),
  );
  expect(onChange).toHaveBeenCalledWith([
    expect.objectContaining({
      name: 'Perspective 1',
      fields: [],
      measures: 'related',
    }),
  ]);
});

test('edits name and deletes', async () => {
  const onChange = jest.fn();
  render(
    <PerspectivesEditor
      model={{
        ...model,
        perspectives: [
          { id: 'p', name: 'Desk', fields: ['symbol'], measures: 'all' },
        ],
      }}
      fields={fields}
      onChange={onChange}
    />,
  );
  expect(screen.getByDisplayValue('Desk')).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole('button', { name: 'Delete perspective Desk' }),
  );
  expect(onChange).toHaveBeenLastCalledWith([]);
});
