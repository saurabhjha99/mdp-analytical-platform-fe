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
/** Dashboard buttons and navigators (va14): settings kept in the layout's meta. */
export type ButtonActionType = 'bookmark' | 'tab' | 'drillthrough' | 'url';

export interface ButtonAction {
  type: ButtonActionType;
  /** bookmark: a report bookmark's id. */
  bookmarkId?: string;
  /** tab: the layout id of the tab to show. */
  tabId?: string;
  /** drillthrough: the dashboard to open with the current filter values. */
  dashboardId?: number;
  /** url: where to go. */
  url?: string;
  newTab?: boolean;
}

export interface ButtonSettings {
  label: string;
  style: 'primary' | 'secondary' | 'link';
  action: ButtonAction;
}

export const DEFAULT_BUTTON: ButtonSettings = {
  label: '',
  style: 'primary',
  action: { type: 'tab' },
};

/** Only web addresses and paths on this site; never script or data URLs. */
export const isSafeUrl = (url: string): boolean =>
  /^(https?:\/\/[^\s]+|\/[^\s/][^\s]*|\/)$/i.test(url.trim());

/** Why the button can't run its action yet, if anything. */
export function actionProblem(settings: ButtonSettings): string | null {
  const { action } = settings;
  if (!settings.label.trim()) return 'label';
  if (action.type === 'bookmark' && !action.bookmarkId) return 'bookmark';
  if (action.type === 'tab' && !action.tabId) return 'tab';
  if (action.type === 'drillthrough' && !action.dashboardId) return 'dashboard';
  if (action.type === 'url' && !(action.url && isSafeUrl(action.url)))
    return 'url';
  return null;
}
