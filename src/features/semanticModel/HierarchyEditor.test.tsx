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
import { fireEvent, render, screen } from 'spec/helpers/testing-library';
import { HierarchyEditor } from './HierarchyEditor';
import { ModelColumn, SemanticModel } from './types';

const field = (name: string, label: string, type = 'STRING'): ModelColumn => ({
  name,
  label,
  type,
  dataset_id: 1,
});

const fields = [
  field('trade_id', 'Trade ID'),
  field('client_code', 'Client code'),
  field('cm_clients__client_code', 'Clients › Client code'),
  field('cm_clients__client_segment', 'Clients › Segment'),
  field('cm_clients__city', 'Clients › City'),
  field('date__year', 'Date › Year', 'INTEGER'),
];

const model: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
};

test('a new hierarchy starts from descriptive fields of a joined table', () => {
  const onChange = jest.fn();
  render(<HierarchyEditor model={model} fields={fields} onChange={onChange} />);
  expect(screen.queryByText('automatic')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /New hierarchy/ }));
  expect(onChange).toHaveBeenCalledWith([
    expect.objectContaining({
      name: 'Hierarchy 1',
      levels: ['cm_clients__client_segment', 'cm_clients__city'],
    }),
  ]);
});

test('date hierarchies appear with a calendar; levels can be removed', () => {
  const onChange = jest.fn();
  render(
    <HierarchyEditor
      model={{
        ...model,
        calendar: {
          dataset_id: 1,
          column: 'trade_date',
          fiscal_year_start_month: 4,
          time_intelligence: [],
        },
        hierarchies: [
          {
            id: 'h',
            name: 'Client',
            levels: [
              'cm_clients__client_segment',
              'cm_clients__city',
              'trade_id',
            ],
          },
        ],
      }}
      fields={fields}
      onChange={onChange}
    />,
  );
  expect(screen.getAllByText('automatic')).toHaveLength(2);
  expect(screen.getByText('Fiscal date')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove level 3' }));
  expect(onChange).toHaveBeenCalledWith([
    expect.objectContaining({
      levels: ['cm_clients__client_segment', 'cm_clients__city'],
    }),
  ]);
  // A hierarchy keeps at least two levels.
  expect(screen.getByRole('button', { name: 'Remove level 1' })).toBeEnabled();
});
