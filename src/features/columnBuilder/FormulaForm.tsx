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
import { useRef, useState } from 'react';
import type { TextAreaRef } from 'antd/es/input/TextArea';
import { t } from '@apache-superset/core/translation';
import { Flex, Input, Select, Typography } from '@superset-ui/core/components';
import { FormulaColumn, SourceColumn } from './types';

interface FormulaFunction {
  name: string;
  /** Inserted text; "|" marks where the cursor goes. */
  template: string;
  description: string;
  category: string;
}

/** Mirrors the backend allow-list in superset/mdp/column_builder/formula.py. */
export const FORMULA_FUNCTIONS: FormulaFunction[] = [
  {
    category: t('Logic'),
    name: 'IF',
    template: 'IF(|, , )',
    description: t('IF(condition, value if true, value if false)'),
  },
  {
    category: t('Logic'),
    name: 'COALESCE',
    template: 'COALESCE(|, )',
    description: t('First value that is not empty'),
  },
  {
    category: t('Logic'),
    name: 'NULLIF',
    template: 'NULLIF(|, 0)',
    description: t(
      'Empty when both values are equal, e.g. to avoid dividing by 0',
    ),
  },
  {
    category: t('Math'),
    name: 'ROUND',
    template: 'ROUND(|, 2)',
    description: t('Round to a number of decimals'),
  },
  {
    category: t('Math'),
    name: 'ABS',
    template: 'ABS(|)',
    description: t('Absolute value'),
  },
  {
    category: t('Math'),
    name: 'FLOOR',
    template: 'FLOOR(|)',
    description: t('Round down'),
  },
  {
    category: t('Math'),
    name: 'CEILING',
    template: 'CEILING(|)',
    description: t('Round up'),
  },
  {
    category: t('Math'),
    name: 'POWER',
    template: 'POWER(|, 2)',
    description: t('Raise to a power'),
  },
  {
    category: t('Math'),
    name: 'SQRT',
    template: 'SQRT(|)',
    description: t('Square root'),
  },
  {
    category: t('Math'),
    name: 'MOD',
    template: 'MOD(|, 2)',
    description: t('Remainder after dividing'),
  },
  {
    category: t('Math'),
    name: 'GREATEST',
    template: 'GREATEST(|, )',
    description: t('Largest of the values'),
  },
  {
    category: t('Math'),
    name: 'LEAST',
    template: 'LEAST(|, )',
    description: t('Smallest of the values'),
  },
  {
    category: t('Text'),
    name: 'CONCAT',
    template: 'CONCAT(|, )',
    description: t('Join text together'),
  },
  {
    category: t('Text'),
    name: 'UPPER',
    template: 'UPPER(|)',
    description: t('UPPERCASE'),
  },
  {
    category: t('Text'),
    name: 'LOWER',
    template: 'LOWER(|)',
    description: t('lowercase'),
  },
  {
    category: t('Text'),
    name: 'TRIM',
    template: 'TRIM(|)',
    description: t('Remove spaces at both ends'),
  },
  {
    category: t('Text'),
    name: 'LENGTH',
    template: 'LENGTH(|)',
    description: t('Number of characters'),
  },
  {
    category: t('Text'),
    name: 'LEFT',
    template: 'LEFT(|, 3)',
    description: t('First characters'),
  },
  {
    category: t('Text'),
    name: 'RIGHT',
    template: 'RIGHT(|, 3)',
    description: t('Last characters'),
  },
  {
    category: t('Text'),
    name: 'MID',
    template: 'MID(|, 1, 3)',
    description: t('MID(text, start, count)'),
  },
  {
    category: t('Text'),
    name: 'REPLACE',
    template: "REPLACE(|, 'find', 'replace with')",
    description: t('Replace text'),
  },
  {
    category: t('Text'),
    name: 'CONTAINS',
    template: "CONTAINS(|, 'text')",
    description: t('True when the text contains the value (any case)'),
  },
  {
    category: t('Date'),
    name: 'YEAR',
    template: 'YEAR(|)',
    description: t('Year of a date'),
  },
  {
    category: t('Date'),
    name: 'QUARTER',
    template: 'QUARTER(|)',
    description: t('Quarter (1–4)'),
  },
  {
    category: t('Date'),
    name: 'MONTH',
    template: 'MONTH(|)',
    description: t('Month number (1–12)'),
  },
  {
    category: t('Date'),
    name: 'DAY',
    template: 'DAY(|)',
    description: t('Day of the month'),
  },
  {
    category: t('Date'),
    name: 'WEEKDAY',
    template: 'WEEKDAY(|)',
    description: t('Day of the week, Monday = 1'),
  },
  {
    category: t('Date'),
    name: 'HOUR',
    template: 'HOUR(|)',
    description: t('Hour of the day'),
  },
  {
    category: t('Date'),
    name: 'TODAY',
    template: 'TODAY()|',
    description: t("Today's date"),
  },
  {
    category: t('Date'),
    name: 'DATEDIFF',
    template: "DATEDIFF(|, TODAY(), 'day')",
    description: t(
      "DATEDIFF(start, end, 'day' | 'week' | 'month' | 'quarter' | 'year')",
    ),
  },
];

export function FormulaForm({
  value,
  onChange,
  columns,
}: {
  value: FormulaColumn;
  onChange: (value: FormulaColumn) => void;
  columns: SourceColumn[];
}) {
  const textArea = useRef<TextAreaRef>(null);
  // Remounting the pickers after each insert resets them to their placeholder.
  const [insertCount, setInsertCount] = useState(0);

  /** Insert text at the cursor; "|" in the text marks the new cursor position. */
  const insert = (snippet: string) => {
    const element = textArea.current?.resizableTextArea?.textArea;
    const text = value.formula;
    const start = element?.selectionStart ?? text.length;
    const end = element?.selectionEnd ?? text.length;
    const cursorOffset = snippet.includes('|')
      ? snippet.indexOf('|')
      : snippet.length;
    const clean = snippet.replace('|', '');
    const next = text.slice(0, start) + clean + text.slice(end);
    onChange({ ...value, formula: next });
    setInsertCount(count => count + 1);
    requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const position = start + cursorOffset;
      element.setSelectionRange(position, position);
    });
  };

  const categories = [...new Set(FORMULA_FUNCTIONS.map(fn => fn.category))];

  return (
    <Flex vertical gap="small">
      <Input.TextArea
        ref={textArea}
        aria-label={t('Formula')}
        value={value.formula}
        onChange={event => onChange({ ...value, formula: event.target.value })}
        autoSize={{ minRows: 3, maxRows: 8 }}
        placeholder={t('e.g. ROUND([sales] * 1.18, 2)')}
        spellCheck={false}
      />
      <Flex gap="small" wrap="wrap">
        <Flex vertical flex="1 1 200px">
          <Select
            key={`column-${insertCount}`}
            ariaLabel={t('Insert column')}
            placeholder={t('Insert column')}
            options={columns.map(column => ({
              value: column.column_name,
              label: column.verbose_name || column.column_name,
            }))}
            value={null}
            onChange={name => name && insert(`[${String(name)}]|`)}
            showSearch
          />
        </Flex>
        <Flex vertical flex="1 1 200px">
          <Select
            key={`function-${insertCount}`}
            ariaLabel={t('Insert function')}
            placeholder={t('Insert function')}
            options={categories.map(category => ({
              label: category,
              options: FORMULA_FUNCTIONS.filter(
                fn => fn.category === category,
              ).map(fn => ({
                value: fn.name,
                label: `${fn.name} — ${fn.description}`,
              })),
            }))}
            value={null}
            onChange={name => {
              const fn = FORMULA_FUNCTIONS.find(item => item.name === name);
              if (fn) insert(fn.template);
            }}
            showSearch
          />
        </Flex>
      </Flex>
      <Typography.Text type="secondary">
        {t(
          'Write column names in [square brackets] and text in single quotes. ' +
            'Operators: + - * / || = <> > >= < <= AND OR NOT, IS NULL, IN (...), BETWEEN. ' +
            'Press Preview to check the formula.',
        )}
      </Typography.Text>
    </Flex>
  );
}

export default FormulaForm;
