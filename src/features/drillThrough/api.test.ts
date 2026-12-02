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
import rison from 'rison';
import { clickedValues, targetUrl } from './api';

const target = {
  id: 7,
  title: 'Client detail',
  slug: null,
  fields: ['segment', 'city'],
};

test('only the fields the target accepts go into its URL', () => {
  const url = targetUrl(
    target,
    [
      { col: 'segment', val: 'Institutional' },
      { col: 'sector', val: 'IT' },
      { col: 'city', val: 'Pune' },
    ],
    3,
  );
  const [path, query] = url.split('?');
  expect(path).toBe('/dashboard/7/');
  const params = new URLSearchParams(query);
  expect(rison.decode(params.get('f') as string)).toEqual({
    segment: 'Institutional',
    city: 'Pune',
  });
  expect(params.get('drill_from')).toBe('3');
});

test('a dashboard slug is used when it has one', () => {
  expect(targetUrl({ ...target, slug: 'clients' }, [], 3)).toContain(
    '/dashboard/clients/',
  );
});

test('clicked values come from equality filters', () => {
  expect(
    clickedValues([
      { col: 'segment', op: '==', val: 'HNI' },
      { col: 'city', op: 'IN', val: ['Pune'] },
      { col: 'amount', op: '>', val: 5 },
      { col: { label: 'x' }, op: '==', val: 1 },
    ]),
  ).toEqual([
    { col: 'segment', val: 'HNI' },
    { col: 'city', val: 'Pune' },
  ]);
});
