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
import { appUrl, firstDashboard, move } from './api';

test('move swaps neighbours and ignores moves past the ends', () => {
  expect(move(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
  expect(move(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
  expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
});

test('the first dashboard opens, skipping links and empty sections', () => {
  const sections = [
    {
      title: 'Links',
      items: [{ type: 'link' as const, title: 'x', url: 'https://x' }],
    },
    { title: 'Empty', items: [] },
    {
      title: 'Desk',
      items: [{ type: 'dashboard' as const, id: 7, title: 'D', url: '/d/7/' }],
    },
  ];
  expect(firstDashboard(sections)?.id).toBe(7);
  expect(firstDashboard([])).toBeNull();
});

test('app URLs carry the selected dashboard', () => {
  expect(appUrl('u')).toBe('/app/u/');
  expect(appUrl('u', 7)).toBe('/app/u/?dashboard=7');
});
