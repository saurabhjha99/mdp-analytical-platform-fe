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
import { DatasourceType, QueryFormData } from '@superset-ui/core';
import { render, screen, userEvent } from 'spec/helpers/testing-library';
import HierarchyBar, { hierarchyTarget, withLevels } from './HierarchyBar';

const DRILL_INFO = {
  result: {
    columns: [
      { column_name: 'segment', verbose_name: 'Client › Segment' },
      { column_name: 'city', verbose_name: 'Client › City' },
      { column_name: 'client', verbose_name: null },
    ],
    hierarchies: [
      { id: 'geo', name: 'Client', levels: ['segment', 'city', 'client'] },
    ],
  },
};

beforeEach(() => fetchMock.clearHistory().removeRoutes());

test('adds levels after what is there, without repeats', () => {
  expect(withLevels(['side', 'city'], ['segment', 'city'])).toEqual([
    'side',
    'city',
    'segment',
  ]);
  expect(withLevels(undefined, ['a'])).toEqual(['a']);
});

test('pivot rows win over dimensions', () => {
  const formData = { groupbyRows: [], groupby: [] } as unknown as QueryFormData;
  expect(hierarchyTarget(formData)).toBe('groupbyRows');
  expect(hierarchyTarget({ groupby: [] } as unknown as QueryFormData)).toBe(
    'groupby',
  );
  expect(hierarchyTarget({} as QueryFormData)).toBeNull();
});

test('adds a hierarchy to the chart in one step', async () => {
  fetchMock.get('glob:*/api/v1/dataset/5/drill_info/*', DRILL_INFO);
  const setControlValue = jest.fn();
  render(
    <HierarchyBar
      datasourceId={5}
      datasourceType={DatasourceType.Table}
      formData={{ groupbyRows: ['side'] } as unknown as QueryFormData}
      setControlValue={setControlValue}
    />,
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Add hierarchy Client' }),
  );
  await userEvent.click(await screen.findByText('Add down to Client › City'));
  expect(setControlValue).toHaveBeenCalledWith('groupbyRows', [
    'side',
    'segment',
    'city',
  ]);
});

test('shows nothing for a dataset without hierarchies', async () => {
  fetchMock.get('glob:*/api/v1/dataset/6/drill_info/*', {
    result: { columns: [], hierarchies: [] },
  });
  const { container } = render(
    <HierarchyBar
      datasourceId={6}
      datasourceType={DatasourceType.Table}
      formData={{ groupby: [] } as unknown as QueryFormData}
      setControlValue={jest.fn()}
    />,
  );
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(container).toBeEmptyDOMElement();
});
