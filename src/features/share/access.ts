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
import type Subject from 'src/types/Subject';

/**
 * Who can see a dashboard or chart, and the rules for changing it (sd03).
 *
 * Editors can always open and change the item. Viewers narrow who can open
 * it: with no viewers, everyone who can read the item's data can open it;
 * with at least one, only the viewers, the editors and admins can.
 */
export type Permission = 'view' | 'edit';
export type ShareResource = 'dashboard' | 'chart';

export interface Access {
  editors: Subject[];
  viewers: Subject[];
}

export interface Person {
  subject: Subject;
  permission: Permission;
}

const ids = (subjects: Subject[]) => new Set(subjects.map(s => s.id));

const union = (base: Subject[], extra: Subject[]) => {
  const known = ids(base);
  return [...base, ...extra.filter(s => !known.has(s.id))];
};

const without = (subjects: Subject[], remove: Set<number>) =>
  subjects.filter(s => !remove.has(s.id));

/** Open to everyone who can read the data (no viewer list). */
export const isOpen = (access: Access) => access.viewers.length === 0;

/** Everyone listed, editors first, each once with their highest permission. */
export function people(access: Access): Person[] {
  const editorIds = ids(access.editors);
  return [
    ...access.editors.map(subject => ({
      subject,
      permission: 'edit' as const,
    })),
    ...access.viewers
      .filter(s => !editorIds.has(s.id))
      .map(subject => ({ subject, permission: 'view' as const })),
  ];
}

/**
 * Give subjects a permission. Editing includes viewing, so new editors leave
 * the viewer list, unless that would empty it and open the item to everyone.
 */
export function grant(
  access: Access,
  subjects: Subject[],
  permission: Permission,
): Access {
  if (permission === 'edit') {
    const editors = union(access.editors, subjects);
    const viewers = without(access.viewers, ids(subjects));
    return {
      editors,
      viewers: viewers.length || isOpen(access) ? viewers : access.viewers,
    };
  }
  const editorIds = ids(access.editors);
  return {
    editors: access.editors,
    viewers: union(
      access.viewers,
      subjects.filter(s => !editorIds.has(s.id)),
    ),
  };
}

/** Change one listed person's permission. */
export function change(
  access: Access,
  subject: Subject,
  permission: Permission,
): Access {
  if (permission === 'edit') return grant(access, [subject], 'edit');
  return {
    editors: without(access.editors, new Set([subject.id])),
    viewers: union(access.viewers, [subject]),
  };
}

/** Remove someone's access entirely. */
export function revoke(access: Access, subject: Subject): Access {
  const gone = new Set([subject.id]);
  return {
    editors: without(access.editors, gone),
    viewers: without(access.viewers, gone),
  };
}

/** Would this change open a private item to everyone who can read its data? */
export const opensUp = (before: Access, after: Access) =>
  !isOpen(before) && isOpen(after);

/** Would this change make an open item private? */
export const closesDown = (before: Access, after: Access) =>
  isOpen(before) && !isOpen(after);
