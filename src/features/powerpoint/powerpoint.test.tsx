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
import { act, render, screen } from 'spec/helpers/testing-library';
import { fit } from './deck';
import PowerPointExportHost, {
  describeFilters,
  openPowerPointExport,
} from './PowerPointExport';

test('pictures keep their proportions and are centred', () => {
  const box = { x: 0, y: 0, w: 10, h: 5 };
  expect(fit(400, 400, box)).toEqual({ x: 2.5, y: 0, w: 5, h: 5 });
  expect(fit(2000, 500, box)).toEqual({ x: 0, y: 1.25, w: 10, h: 2.5 });
});

test('the cover lists the filters that have values', () => {
  expect(
    describeFilters({
      nativeFilters: {
        filters: {
          a: { name: 'Segment' },
          b: { name: 'City' },
          c: { name: 'Date' },
        },
      },
      dataMask: {
        a: { filterState: { value: ['Retail', 'HNI'] } },
        b: { filterState: { value: [] } },
        c: { filterState: { value: 'Last week' } },
        d: { filterState: { value: ['x'] } },
      },
    }),
  ).toEqual(['Segment: Retail, HNI', 'Date: Last week']);
});

test('a label that blocks images blocks the export', async () => {
  document.body.innerHTML = '<div class="dashboard"></div>';
  fetchMock.removeRoutes().clearHistory();
  fetchMock.get('glob:*/api/v1/sensitivity_label/dashboard/4', {
    label: null,
    effective: {
      id: 'secret',
      name: 'Secret',
      color: '#c62828',
      description: '',
      export: 'block_all',
      rank: 3,
    },
    inherited_from: null,
    justification: null,
    can_set: false,
  });
  render(<PowerPointExportHost />, { useRedux: true });
  act(() => openPowerPointExport({ dashboardId: 4, title: 'Desk' }));
  expect(
    await screen.findByText(/Labelled Secret: exporting images or PDFs/),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
});
