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
import HierarchySlicerModal from './HierarchySlicerModal';

jest.mock('src/features/personalData/api', () => ({
  searchDatasets: jest.fn(async () => ({
    data: [{ value: 5, label: 'trading_model (Demo)' }],
    totalCount: 1,
  })),
}));

beforeEach(() => {
  fetchMock.clearHistory().removeRoutes();
  fetchMock.get('glob:*/api/v1/dataset/5/drill_info/*', {
    result: {
      columns: [
        { column_name: 'segment', verbose_name: 'Segment' },
        { column_name: 'city', verbose_name: 'City' },
      ],
      hierarchies: [{ id: 'geo', name: 'Client', levels: ['segment', 'city'] }],
    },
  });
});

test('adds the chosen hierarchy as filters', async () => {
  const onAdd = jest.fn();
  render(<HierarchySlicerModal show onHide={jest.fn()} onAdd={onAdd} />);
  const add = screen.getByRole('button', { name: 'Add filters' });
  expect(add).toBeDisabled();
  await userEvent.click(
    screen.getByRole('combobox', { name: 'Semantic model' }),
  );
  await userEvent.click(await screen.findByText('trading_model (Demo)'));
  expect(await screen.findByText('Segment › City')).toBeInTheDocument();
  await userEvent.click(add);
  expect(onAdd).toHaveBeenCalledWith({
    dataset: { value: 5, label: 'trading_model (Demo)' },
    levels: [
      { column: 'segment', label: 'Segment' },
      { column: 'city', label: 'City' },
    ],
  });
});
