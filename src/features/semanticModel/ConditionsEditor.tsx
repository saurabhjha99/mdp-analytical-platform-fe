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
import { Button, Flex, Input, Select } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { Condition, ConditionOp, Scalar } from './types';

export const OPS: ConditionOp[] = [
  '==',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
  'IN',
  'NOT IN',
  'LIKE',
  'IS NULL',
  'IS NOT NULL',
];

/** A typed value from what was typed: numbers stay numbers. */
export function parseValue(text: string): Scalar {
  const trimmed = text.trim();
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  return text;
}

/** The value a condition needs, from the text box. */
export function conditionValue(
  op: ConditionOp,
  text: string,
): Condition['value'] {
  if (op === 'IS NULL' || op === 'IS NOT NULL') return null;
  if (op === 'IN' || op === 'NOT IN') {
    return text
      .split(',')
      .map(v => v.trim())
      .filter(Boolean)
      .map(parseValue);
  }
  return parseValue(text);
}

export const valueText = (value: Condition['value']) =>
  Array.isArray(value) ? value.join(', ') : value == null ? '' : String(value);

interface Props {
  conditions: Condition[];
  fieldOptions: { value: string; label: string }[];
  onChange: (conditions: Condition[]) => void;
}

/** Rows of "field operator value" conditions on model fields. */
export function ConditionRows({ conditions, fieldOptions, onChange }: Props) {
  const set = (position: number, next: Condition) =>
    onChange(conditions.map((c, i) => (i === position ? next : c)));
  return (
    <>
      {conditions.map((condition, position) => (
        <Flex key={position} vertical gap={4}>
          <Flex gap={4} align="center">
            <div style={{ flex: 1, minWidth: 0 }}>
              <Select
                ariaLabel={t('Condition %s field', position + 1)}
                value={condition.field}
                options={fieldOptions}
                showSearch
                onChange={value =>
                  set(position, { ...condition, field: String(value) })
                }
              />
            </div>
            <Button
              buttonStyle="link"
              buttonSize="xsmall"
              aria-label={t('Remove condition %s', position + 1)}
              icon={<Icons.CloseOutlined iconSize="s" />}
              onClick={() =>
                onChange(conditions.filter((_, i) => i !== position))
              }
            />
          </Flex>
          <Flex gap={4} align="center">
            <div style={{ width: 120, flexShrink: 0 }}>
              <Select
                ariaLabel={t('Condition %s operator', position + 1)}
                value={condition.op}
                options={OPS.map(op => ({ value: op, label: op }))}
                onChange={value => {
                  const op = value as ConditionOp;
                  set(position, {
                    ...condition,
                    op,
                    value: conditionValue(op, valueText(condition.value)),
                  });
                }}
              />
            </div>
            {condition.op !== 'IS NULL' && condition.op !== 'IS NOT NULL' && (
              <Input
                aria-label={t('Condition %s value', position + 1)}
                placeholder={
                  condition.op === 'IN' || condition.op === 'NOT IN'
                    ? t('a, b, c')
                    : t('Value')
                }
                value={valueText(condition.value)}
                onChange={event =>
                  set(position, {
                    ...condition,
                    value: conditionValue(condition.op, event.target.value),
                  })
                }
              />
            )}
          </Flex>
        </Flex>
      ))}
    </>
  );
}
