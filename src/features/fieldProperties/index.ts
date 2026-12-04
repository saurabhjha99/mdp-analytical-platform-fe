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
import { t } from '@apache-superset/core/translation';

/** Field properties (md09), kept in a column's `extra` JSON. */
export const FIELD_PROPERTY_KEYS = [
  'mdp_category',
  'mdp_summarize',
  'mdp_format',
] as const;
export type FieldPropertyKey = (typeof FIELD_PROPERTY_KEYS)[number];

export const CATEGORY_OPTIONS = [
  { value: 'address', label: t('Address') },
  { value: 'city', label: t('City') },
  { value: 'state', label: t('State or province') },
  { value: 'country', label: t('Country') },
  { value: 'postal_code', label: t('Postal code') },
  { value: 'latitude', label: t('Latitude') },
  { value: 'longitude', label: t('Longitude') },
  { value: 'place', label: t('Place') },
  { value: 'web_url', label: t('Web URL (shown as a link)') },
  { value: 'image_url', label: t('Image URL (shown as a picture)') },
  { value: 'email', label: t('Email (shown as a mail link)') },
];

export const SUMMARIZE_OPTIONS = [
  { value: 'sum', label: t('Sum') },
  { value: 'avg', label: t('Average') },
  { value: 'min', label: t('Minimum') },
  { value: 'max', label: t('Maximum') },
  { value: 'count', label: t('Count') },
  { value: 'count_distinct', label: t('Count (distinct)') },
  { value: 'none', label: t("Don't summarize") },
];

export const FORMAT_OPTIONS = [
  { value: ',d', label: t('Whole number (1,235)') },
  { value: ',.2f', label: t('Decimal (1,234.57)') },
  { value: '.1%', label: t('Percent (12.3%)') },
  { value: '.3s', label: t('Short (1.23k)') },
  { value: '$,.2f', label: t('Currency ($1,234.57)') },
];

const SUGGESTIONS: [RegExp, string][] = [
  [/(^|_)(lat|latitude)$/, 'latitude'],
  [/(^|_)(lon|lng|long|longitude)$/, 'longitude'],
  [/(image|img|photo|logo|thumbnail|avatar)_?(url|link)?$/, 'image_url'],
  [/(url|link|website|homepage)$/, 'web_url'],
  [/e?mail(_?address)?$/, 'email'],
  [/(postal|post|zip|pin)_?(code)?$/, 'postal_code'],
  [/(^|_)(country|nation)(_?(name|code))?$/, 'country'],
  [/(^|_)(state|province|region_name)$/, 'state'],
  [/(^|_)(city|town)(_?name)?$/, 'city'],
  [/(^|_)address(_?line_?\d)?$/, 'address'],
];

/** A category suggested by the column's name (superset/mdp/model/field_properties.py). */
export function suggestCategory(name: string): string | null {
  const lowered = name.toLowerCase();
  return SUGGESTIONS.find(([pattern]) => pattern.test(lowered))?.[1] ?? null;
}

/** Copy the field properties out of `extra` onto the column for editing. */
export function liftFieldProperties<T extends { extra?: unknown }>(
  column: T,
  extra: Record<string, unknown>,
): T & Partial<Record<FieldPropertyKey, string>> {
  const lifted: Partial<Record<FieldPropertyKey, string>> = {};
  FIELD_PROPERTY_KEYS.forEach(key => {
    if (typeof extra[key] === 'string') lifted[key] = extra[key] as string;
  });
  return { ...column, ...lifted };
}

/** Write the edited field properties back into `extra` (cleared ones removed). */
export function foldFieldProperties(
  item: object,
  extra: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...extra };
  FIELD_PROPERTY_KEYS.forEach(key => {
    if (!(key in item)) return;
    const value = (item as Record<string, unknown>)[key];
    if (typeof value === 'string' && value.trim()) next[key] = value.trim();
    else delete next[key];
  });
  return next;
}
