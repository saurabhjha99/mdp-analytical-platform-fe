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
import { AppliedSteps } from './AppliedSteps';
import { starterStep, STEPS, summarize } from './steps';
import { PreviewColumn, Step } from './types';

const columns: PreviewColumn[] = [
  { name: 'country', type: 'STRING' },
  { name: 'sales', type: 'FLOAT' },
];

const steps: Step[] = [
  {
    type: 'filter_rows',
    conditions: [{ column: 'country', operator: '==', value: 'USA' }],
  },
  {
    type: 'group_by',
    columns: ['country'],
    aggregations: [{ function: 'sum', column: 'sales', name: 'total' }],
    enabled: false,
  },
];

test('every step type has a starter step and a summary', () => {
  STEPS.forEach(({ type }) => {
    const step = starterStep(type, columns);
    expect(step.type).toBe(type);
    expect(typeof summarize(step)).toBe('string');
  });
});

test('summaries say what a step does', () => {
  expect(summarize(steps[0])).toBe('country = USA');
  expect(summarize(steps[1])).toBe('by country');
  expect(
    summarize({
      type: 'keep_rows',
      count: 3,
      order_by: [{ column: 'total', descending: true }],
    }),
  ).toBe('Top 3 by total');
});

test('choose columns starts with every column', () => {
  expect(starterStep('choose_columns', columns)).toEqual({
    type: 'choose_columns',
    columns: ['country', 'sales'],
  });
});

const renderSteps = (failing: number | null = null) => {
  const handlers = {
    onSelect: jest.fn(),
    onAdd: jest.fn(),
    onEdit: jest.fn(),
    onToggle: jest.fn(),
    onMove: jest.fn(),
    onDelete: jest.fn(),
  };
  render(
    <AppliedSteps
      sourceLabel="sales"
      steps={steps}
      selected={2}
      failing={failing}
      {...handlers}
    />,
  );
  return handlers;
};

test('lists the source and each step with its summary', () => {
  renderSteps();
  expect(screen.getByText('sales')).toBeInTheDocument();
  expect(screen.getByText('1. Filter rows')).toBeInTheDocument();
  expect(screen.getByText('2. Group by')).toBeInTheDocument();
  expect(screen.getByText('country = USA')).toBeInTheDocument();
});

test('selecting a step previews the data after it', () => {
  const { onSelect } = renderSteps();
  fireEvent.click(screen.getByRole('button', { name: 'Step 1: Filter rows' }));
  expect(onSelect).toHaveBeenCalledWith(1);
});

test('steps can be turned off, moved, edited and deleted', () => {
  const { onToggle, onMove, onEdit, onDelete, onSelect } = renderSteps();
  expect(screen.getByRole('switch', { name: 'Step 2 on' })).not.toBeChecked();
  fireEvent.click(screen.getByRole('switch', { name: 'Step 1 on' }));
  expect(onToggle).toHaveBeenCalledWith(0);
  fireEvent.click(screen.getByRole('button', { name: 'Move step 1 down' }));
  expect(onMove).toHaveBeenCalledWith(0, 1);
  expect(screen.getByRole('button', { name: 'Move step 1 up' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Edit step 2' }));
  expect(onEdit).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole('button', { name: 'Delete step 2' }));
  expect(onDelete).toHaveBeenCalledWith(1);
  // Clicking the step controls doesn't also select the step.
  expect(onSelect).not.toHaveBeenCalled();
});

test('a fuzzy merge says so in its summary', () => {
  const step: Step = {
    type: 'merge',
    dataset_id: 9,
    how: 'left',
    on: [{ left: 'city', right: 'city' }],
    similarity_threshold: 0.65,
  };
  expect(summarize(step, { 9: 'city_targets' })).toBe(
    'city_targets, fuzzy left join (65%)',
  );
});
