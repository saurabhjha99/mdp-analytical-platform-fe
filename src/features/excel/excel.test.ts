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
import { datasetIdOf, prefillFromFormData } from './AnalyzeInExcelHost';
import { feedUrl, measureKey } from './api';

test('a chart prefills its dimensions and measures, once each', () => {
  const adhoc = { expressionType: 'SQL', label: 'Margin', sqlExpression: 'x' };
  expect(
    prefillFromFormData(
      {
        x_axis: 'trade_date',
        groupby: ['segment', { label: 'custom' }, 'segment'],
        metrics: ['aum', adhoc, 'aum'],
        metric: 'pnl',
      },
      'Holdings',
    ),
  ).toEqual({
    name: 'Holdings',
    columns: ['trade_date', 'segment'],
    metrics: ['pnl', 'aum', adhoc],
  });
});

test('only table datasources can be analyzed', () => {
  expect(datasetIdOf('29__table')).toBe(29);
  expect(datasetIdOf('3__query')).toBeNull();
  expect(datasetIdOf(undefined)).toBeNull();
});

test('feed addresses end in a slash and adhoc measures get their own key', () => {
  expect(feedUrl('u', 'https://bi.example/')).toBe(
    'https://bi.example/odata/excel/u/',
  );
  expect(measureKey('aum')).toBe('aum');
  expect(measureKey({ expressionType: 'SQL', label: 'M' })).toBe('adhoc:M');
});
