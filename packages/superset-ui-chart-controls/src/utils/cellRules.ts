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
/**
 * Icon and link rules for table, pivot table and Big Number cells (va04),
 * as in Power BI's conditional formatting by icons and by web URL.
 */
import { t } from '@apache-superset/core/translation';
import { Comparator } from '../types';

export type CellIconName =
  | 'arrow-up'
  | 'arrow-down'
  | 'arrow-flat'
  | 'caret-up'
  | 'caret-down'
  | 'dot-green'
  | 'dot-amber'
  | 'dot-red'
  | 'dot-grey'
  | 'check'
  | 'cross'
  | 'warning'
  | 'flag'
  | 'star';

export type CellIconTone = 'success' | 'warning' | 'error' | 'neutral';

export const CELL_ICONS: Record<
  CellIconName,
  { label: string; tone: CellIconTone }
> = {
  'arrow-up': { label: t('Arrow up'), tone: 'success' },
  'arrow-down': { label: t('Arrow down'), tone: 'error' },
  'arrow-flat': { label: t('Arrow flat'), tone: 'warning' },
  'caret-up': { label: t('Triangle up'), tone: 'success' },
  'caret-down': { label: t('Triangle down'), tone: 'error' },
  'dot-green': { label: t('Green light'), tone: 'success' },
  'dot-amber': { label: t('Amber light'), tone: 'warning' },
  'dot-red': { label: t('Red light'), tone: 'error' },
  'dot-grey': { label: t('Grey light'), tone: 'neutral' },
  check: { label: t('Check'), tone: 'success' },
  cross: { label: t('Cross'), tone: 'error' },
  warning: { label: t('Warning'), tone: 'warning' },
  flag: { label: t('Flag'), tone: 'error' },
  star: { label: t('Star'), tone: 'warning' },
};

export type CellIconPosition = 'before' | 'after' | 'only';

export interface IconRule {
  column: string;
  operator: Comparator;
  targetValue?: number | string;
  targetValueLeft?: number;
  targetValueRight?: number;
  icon: CellIconName;
  position?: CellIconPosition;
}

/** Ready-made icon sets: rules a user starts from, then adjusts. */
export const ICON_SETS: {
  id: string;
  label: string;
  rules: Omit<IconRule, 'column'>[];
}[] = [
  {
    id: 'arrows',
    label: t('3 arrows (above / around / below zero)'),
    rules: [
      { operator: Comparator.GreaterThan, targetValue: 0, icon: 'arrow-up' },
      { operator: Comparator.Equal, targetValue: 0, icon: 'arrow-flat' },
      { operator: Comparator.LessThan, targetValue: 0, icon: 'arrow-down' },
    ],
  },
  {
    id: 'traffic',
    label: t('Traffic lights (≥ 100 / 50–100 / < 50)'),
    rules: [
      {
        operator: Comparator.GreaterOrEqual,
        targetValue: 100,
        icon: 'dot-green',
      },
      {
        operator: Comparator.BetweenOrLeftEqual,
        targetValueLeft: 50,
        targetValueRight: 100,
        icon: 'dot-amber',
      },
      { operator: Comparator.LessThan, targetValue: 50, icon: 'dot-red' },
    ],
  },
  {
    id: 'checks',
    label: t('Check / cross (above / not above zero)'),
    rules: [
      { operator: Comparator.GreaterThan, targetValue: 0, icon: 'check' },
      { operator: Comparator.LessOrEqual, targetValue: 0, icon: 'cross' },
    ],
  },
];

export type LinkMode = 'value' | 'template';

export interface LinkRule {
  column: string;
  /** "value": the column holds the URL; "template": built from the row. */
  mode: LinkMode;
  /** e.g. https://crm.example.com/clients/{client_code} */
  template?: string;
  newTab?: boolean;
}

const toNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return null;
};

/** Whether a cell's value meets a rule's condition. */
export function meetsCondition(
  value: unknown,
  rule: Pick<
    IconRule,
    'operator' | 'targetValue' | 'targetValueLeft' | 'targetValueRight'
  >,
): boolean {
  const { operator, targetValue, targetValueLeft, targetValueRight } = rule;
  switch (operator) {
    case Comparator.None:
      return true;
    case Comparator.IsNull:
      return value === null || value === undefined;
    case Comparator.IsNotNull:
      return value !== null && value !== undefined;
    case Comparator.IsTrue:
      return value === true;
    case Comparator.IsFalse:
      return value === false;
    default:
  }
  if (value === null || value === undefined) return false;
  const text = String(value);
  const target = targetValue === undefined ? '' : String(targetValue);
  switch (operator) {
    case Comparator.BeginsWith:
      return text.startsWith(target);
    case Comparator.EndsWith:
      return text.endsWith(target);
    case Comparator.Containing:
      return text.includes(target);
    case Comparator.NotContaining:
      return !text.includes(target);
    default:
  }
  const number = toNumber(value);
  const goal = toNumber(targetValue);
  if (operator === Comparator.Equal)
    return number !== null && goal !== null ? number === goal : text === target;
  if (operator === Comparator.NotEqual)
    return number !== null && goal !== null ? number !== goal : text !== target;
  if (number === null) return false;
  const left = toNumber(targetValueLeft);
  const right = toNumber(targetValueRight);
  switch (operator) {
    case Comparator.GreaterThan:
      return goal !== null && number > goal;
    case Comparator.LessThan:
      return goal !== null && number < goal;
    case Comparator.GreaterOrEqual:
      return goal !== null && number >= goal;
    case Comparator.LessOrEqual:
      return goal !== null && number <= goal;
    case Comparator.Between:
      return left !== null && right !== null && number > left && number < right;
    case Comparator.BetweenOrEqual:
      return left !== null && right !== null && number >= left && number <= right;
    case Comparator.BetweenOrLeftEqual:
      return left !== null && right !== null && number >= left && number < right;
    case Comparator.BetweenOrRightEqual:
      return left !== null && right !== null && number > left && number <= right;
    default:
      return false;
  }
}

/** The icon for a cell: the first of the column's rules it meets. */
export function cellIcon(
  rules: IconRule[] | undefined,
  column: string,
  value: unknown,
): { icon: CellIconName; position: CellIconPosition } | undefined {
  const rule = (rules ?? []).find(
    r => r.column === column && r.icon in CELL_ICONS && meetsCondition(value, r),
  );
  return rule ? { icon: rule.icon, position: rule.position ?? 'before' } : undefined;
}

const SAFE_URL = /^(https?:\/\/|mailto:|\/(?!\/))/i;

/** A link only to the web, email or this site: never javascript: and the like. */
export function safeUrl(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  return SAFE_URL.test(trimmed) ? trimmed : undefined;
}

/**
 * The link for a cell. A template's {column} placeholders are filled from the
 * row (URL-encoded); {value} is the cell's own value.
 */
export function cellLink(
  rules: LinkRule[] | undefined,
  column: string,
  value: unknown,
  row: Record<string, unknown> = {},
): { href: string; newTab: boolean } | undefined {
  const rule = (rules ?? []).find(r => r.column === column);
  if (!rule || value === null || value === undefined) return undefined;
  let href: string | undefined;
  if (rule.mode === 'template') {
    if (!rule.template) return undefined;
    let missing = false;
    const filled = rule.template.replace(/\{([^{}]+)\}/g, (_, name: string) => {
      const part = name === 'value' ? value : row[name];
      if (part === null || part === undefined) {
        missing = true;
        return '';
      }
      return encodeURIComponent(String(part));
    });
    href = missing ? undefined : safeUrl(filled);
  } else {
    href = safeUrl(value);
  }
  return href ? { href, newTab: rule.newTab !== false } : undefined;
}
