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
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';

export type Kind =
  | 'text'
  | 'textarea'
  | 'bool'
  | 'int'
  | 'color'
  | 'image'
  | 'secret'
  | 'json'
  | 'select';

export interface SettingItem {
  key: string;
  label: string;
  kind: Kind;
  help: string;
  restart: boolean;
  choices: string[];
  changed: boolean;
  value: unknown;
  default?: unknown;
  is_set?: boolean;
}

export interface SettingsGroup {
  id: string;
  label: string;
  description: string;
  settings: SettingItem[];
}

export interface Flag {
  name: string;
  description: string;
  lifecycle: string;
  value: boolean;
  default: boolean;
  changed: boolean;
  restart: boolean;
}

export interface InstallationItem {
  key: string;
  label: string;
  where: string;
  value: string;
}

export interface LinkSection {
  title: string;
  links: { label: string; url: string; icon?: string }[];
}

export interface AdminSettings {
  groups: SettingsGroup[];
  flags: Flag[];
  installation: InstallationItem[];
  links: LinkSection[];
}

const BASE = '/api/v1/admin_settings/';

async function call<T>(
  method: 'get' | 'put' | 'post' | 'delete',
  endpoint: string,
  body?: object,
): Promise<T> {
  try {
    const { json } = await SupersetClient[method]({
      endpoint,
      ...(body ? { jsonPayload: body } : {}),
    });
    return json as T;
  } catch (response) {
    const error = await getClientErrorObject(response as Response);
    const { message } = error as { message?: unknown };
    throw new Error(
      typeof message === 'string'
        ? message
        : error.error || t('Something went wrong.'),
    );
  }
}

export const loadSettings = () => call<AdminSettings>('get', BASE);

export const saveSettings = (body: {
  changes?: Record<string, unknown>;
  reset?: string[];
  flags?: Record<string, boolean>;
  reset_flags?: string[];
}) => call<AdminSettings>('put', BASE, body);

export const uploadImage = (key: string, dataUrl: string) =>
  call<AdminSettings>('put', `${BASE}image/${key}`, { data_url: dataUrl });

export const removeImage = (key: string) =>
  call<AdminSettings>('delete', `${BASE}image/${key}`);

export const sendTestEmail = (to: string) =>
  call<{ message: string }>('post', `${BASE}test_email`, { to });

/** A short request to the language model with the saved AI settings. */
export const sendTestAi = () =>
  call<{ message: string }>('post', `${BASE}test_ai`, {});

/** A setting's value as the form edits it (JSON as text). */
export function toForm(item: SettingItem): unknown {
  if (item.kind === 'json') return JSON.stringify(item.value ?? null, null, 2);
  if (item.kind === 'secret') return '';
  return item.value ?? (item.kind === 'bool' ? false : '');
}

/** The changes between the form and the saved values. */
export function diff(
  items: SettingItem[],
  form: Record<string, unknown>,
): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  items.forEach(item => {
    if (item.kind === 'image' || !(item.key in form)) return;
    const value = form[item.key];
    if (item.kind === 'secret') {
      if (value) changes[item.key] = value;
      return;
    }
    if (JSON.stringify(value) !== JSON.stringify(toForm(item))) {
      changes[item.key] = value;
    }
  });
  return changes;
}

export function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
