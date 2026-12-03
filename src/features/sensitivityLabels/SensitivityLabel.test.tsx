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
import SensitivityLabel from './SensitivityLabel';
import { Label, lowers } from './api';

const label = (rank: number, name: string): Label => ({
  id: name.toLowerCase(),
  name,
  color: '#c62828',
  description: `${name} data`,
  export: rank > 2 ? 'block_data' : 'allow',
  rank,
});
const GENERAL = label(1, 'General');
const SECRET = label(3, 'Secret');

beforeEach(() => {
  fetchMock.removeRoutes().clearHistory();
  fetchMock.get('glob:*/api/v1/sensitivity_label/', {
    result: [GENERAL, SECRET],
  });
});

test('lowering or removing a label needs a reason', () => {
  expect(lowers(SECRET, GENERAL)).toBe(true);
  expect(lowers(SECRET, null)).toBe(true);
  expect(lowers(GENERAL, SECRET)).toBe(false);
  expect(lowers(null, GENERAL)).toBe(false);
});

test('shows the label that applies, read-only for viewers', async () => {
  fetchMock.get('glob:*/api/v1/sensitivity_label/chart/5', {
    label: null,
    effective: SECRET,
    inherited_from: 'dataset cm_holdings',
    justification: null,
    can_set: false,
  });
  render(<SensitivityLabel kind="chart" id={5} />, { useRedux: true });
  const tag = await screen.findByTestId('sensitivity-label');
  expect(tag).toHaveTextContent('Secret');
  await userEvent.click(tag);
  expect(screen.queryByText('Sensitivity label')).not.toBeInTheDocument();
});

test('editors without a label see "Add label"; viewers see nothing', async () => {
  fetchMock.get('glob:*/api/v1/sensitivity_label/dashboard/1', {
    label: null,
    effective: null,
    inherited_from: null,
    justification: null,
    can_set: true,
  });
  fetchMock.get('glob:*/api/v1/sensitivity_label/dashboard/2', {
    label: null,
    effective: null,
    inherited_from: null,
    justification: null,
    can_set: false,
  });
  render(<SensitivityLabel kind="dashboard" id={1} />, { useRedux: true });
  expect(await screen.findByText('Add label')).toBeInTheDocument();
  render(<SensitivityLabel kind="dashboard" id={2} />, { useRedux: true });
  expect(await screen.findAllByTestId('sensitivity-label')).toHaveLength(1);
});
