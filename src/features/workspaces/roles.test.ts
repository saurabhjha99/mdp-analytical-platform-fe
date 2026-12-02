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
import { atLeast, Workspace } from './api';
import { grantableRoles } from './AddMemberModal';

const workspace = (role: Workspace['my_role']): Workspace => ({
  uuid: 'u',
  name: 'Desk',
  description: null,
  my_role: role,
  members: 0,
  items: 0,
  modified: null,
  member_list: [],
  item_list: [],
});

test('atLeast compares workspace roles', () => {
  expect(atLeast('admin', 'member')).toBe(true);
  expect(atLeast('contributor', 'contributor')).toBe(true);
  expect(atLeast('viewer', 'contributor')).toBe(false);
  expect(atLeast(null, 'viewer')).toBe(false);
});

test('admins grant any role, members every role but admin', () => {
  expect(grantableRoles(workspace('admin'))).toEqual([
    'admin',
    'member',
    'contributor',
    'viewer',
  ]);
  expect(grantableRoles(workspace('member'))).toEqual([
    'member',
    'contributor',
    'viewer',
  ]);
});
