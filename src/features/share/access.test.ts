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
import Subject, { SubjectType } from 'src/types/Subject';
import {
  Access,
  change,
  closesDown,
  grant,
  isOpen,
  opensUp,
  people,
  revoke,
} from './access';

const s = (id: number, type = SubjectType.User): Subject => ({
  id,
  label: `s${id}`,
  type,
});
const idsOf = (subjects: Subject[]) => subjects.map(x => x.id);

const open: Access = { editors: [s(1)], viewers: [] };
const closed: Access = { editors: [s(1)], viewers: [s(2), s(3)] };

test('people lists editors first and each person once', () => {
  const both: Access = { editors: [s(1), s(2)], viewers: [s(2), s(3)] };
  expect(people(both).map(p => [p.subject.id, p.permission])).toEqual([
    [1, 'edit'],
    [2, 'edit'],
    [3, 'view'],
  ]);
});

test('sharing an open item for viewing makes it private', () => {
  const next = grant(open, [s(4, SubjectType.Group)], 'view');
  expect(idsOf(next.viewers)).toEqual([4]);
  expect(closesDown(open, next)).toBe(true);
  expect(isOpen(next)).toBe(false);
});

test('granting view to an editor changes nothing', () => {
  expect(grant(closed, [s(1)], 'view')).toEqual(closed);
});

test('granting edit moves people off the viewer list', () => {
  const next = grant(closed, [s(2)], 'edit');
  expect(idsOf(next.editors)).toEqual([1, 2]);
  expect(idsOf(next.viewers)).toEqual([3]);
});

test('promoting the last viewer keeps the item private', () => {
  const one: Access = { editors: [s(1)], viewers: [s(2)] };
  const next = change(one, s(2), 'edit');
  expect(idsOf(next.editors)).toEqual([1, 2]);
  expect(idsOf(next.viewers)).toEqual([2]);
  expect(opensUp(one, next)).toBe(false);
});

test('granting edit on an open item leaves it open', () => {
  const next = grant(open, [s(5)], 'edit');
  expect(isOpen(next)).toBe(true);
  expect(idsOf(next.editors)).toEqual([1, 5]);
});

test('demoting an editor makes them a viewer', () => {
  const next = change(closed, s(1), 'view');
  expect(idsOf(next.editors)).toEqual([]);
  expect(idsOf(next.viewers)).toEqual([2, 3, 1]);
});

test('removing the last viewer opens the item', () => {
  const one: Access = { editors: [s(1)], viewers: [s(2)] };
  const next = revoke(one, s(2));
  expect(opensUp(one, next)).toBe(true);
  expect(opensUp(closed, revoke(closed, s(2)))).toBe(false);
});
