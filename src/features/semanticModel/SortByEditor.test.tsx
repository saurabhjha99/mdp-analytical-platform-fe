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
import { SortByEditor } from './SortByEditor';
import { ModelColumn, SemanticModel } from './types';

const fields: ModelColumn[] = [
  { name: 'segment', label: 'Segment', type: 'STRING', dataset_id: 1 },
  {
    name: 'segment_rank',
    label: 'Segment rank',
    type: 'INTEGER',
    dataset_id: 1,
  },
  {
    name: 'date__month_name',
    label: 'Date › Month',
    type: 'STRING',
    dataset_id: 1,
  },
  {
    name: 'date__month',
    label: 'Date › Month number',
    type: 'INTEGER',
    dataset_id: 1,
  },
];

const model: SemanticModel = {
  tables: [{ dataset_id: 1, x: 0, y: 0 }],
  fact_dataset_id: 1,
  relationships: [],
  calendar: {
    dataset_id: 1,
    column: 'trade_date',
    fiscal_year_start_month: 4,
    time_intelligence: [],
  },
};

test('calendar names are sorted by their numbers automatically', () => {
  render(<SortByEditor model={model} fields={fields} onChange={jest.fn()} />);
  expect(
    screen.getByText('Date › Month by Date › Month number'),
  ).toBeInTheDocument();
  expect(screen.getAllByText('automatic').length).toBeGreaterThan(0);
});

test('adding a sort picks a field that is not sorted yet', () => {
  const onChange = jest.fn();
  render(<SortByEditor model={model} fields={fields} onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: /Add/ }));
  expect(onChange).toHaveBeenCalledWith({ segment: 'segment_rank' });
});

test('a sort can be removed', () => {
  const onChange = jest.fn();
  render(
    <SortByEditor
      model={{ ...model, sort_by: { segment: 'segment_rank' } }}
      fields={fields}
      onChange={onChange}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Remove sort of Segment' }),
  );
  expect(onChange).toHaveBeenCalledWith({});
});
