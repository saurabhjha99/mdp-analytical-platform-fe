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
import { useState } from 'react';
import { t } from '@apache-superset/core/translation';
import {
  CELL_ICONS,
  CellIcon,
  CellIconName,
  CellIconPosition,
  Comparator,
  ICON_SETS,
  IconRule,
} from '@superset-ui/chart-controls';
import {
  Button,
  Flex,
  Input,
  InputNumber,
  Radio,
  Select,
  Typography,
} from '@superset-ui/core/components';
import RuleListControl, {
  ColumnChoice,
  RuleFormProps,
} from './RuleListControl';

const SINGLE = 'single';

const RANGE = [
  Comparator.Between,
  Comparator.BetweenOrEqual,
  Comparator.BetweenOrLeftEqual,
  Comparator.BetweenOrRightEqual,
];
const NO_VALUE = [Comparator.None, Comparator.IsNull, Comparator.IsNotNull];
const TEXT = [
  Comparator.Containing,
  Comparator.NotContaining,
  Comparator.BeginsWith,
  Comparator.EndsWith,
];

const OPERATORS = [
  { value: Comparator.GreaterThan, label: t('greater than (>)') },
  { value: Comparator.GreaterOrEqual, label: t('at least (≥)') },
  { value: Comparator.LessThan, label: t('less than (<)') },
  { value: Comparator.LessOrEqual, label: t('at most (≤)') },
  { value: Comparator.Equal, label: t('equal to (=)') },
  { value: Comparator.NotEqual, label: t('not equal to (≠)') },
  { value: Comparator.BetweenOrLeftEqual, label: t('from … up to (≤ x <)') },
  { value: Comparator.BetweenOrEqual, label: t('between, inclusive (≤ x ≤)') },
  { value: Comparator.Between, label: t('between, exclusive (< x <)') },
  { value: Comparator.Containing, label: t('containing') },
  { value: Comparator.BeginsWith, label: t('beginning with') },
  { value: Comparator.EndsWith, label: t('ending with') },
  { value: Comparator.IsNull, label: t('is empty') },
  { value: Comparator.IsNotNull, label: t('is not empty') },
  { value: Comparator.None, label: t('any value') },
];

const POSITIONS: { value: CellIconPosition; label: string }[] = [
  { value: 'before', label: t('Before the value') },
  { value: 'after', label: t('After the value') },
  { value: 'only', label: t('Icon only') },
];

const operatorLabel = (operator: Comparator) =>
  OPERATORS.find(o => o.value === operator)?.label ?? operator;

export function describeIconRule(rule: IconRule, columns: ColumnChoice[]) {
  const column =
    columns.find(c => c.value === rule.column)?.label ?? rule.column;
  let condition: string = operatorLabel(rule.operator);
  if (RANGE.includes(rule.operator))
    condition = `${rule.targetValueLeft} ${rule.operator.replace('x', column)} ${rule.targetValueRight}`;
  else if (!NO_VALUE.includes(rule.operator))
    condition = `${column} ${rule.operator} ${rule.targetValue}`;
  else condition = `${column}: ${condition}`;
  return (
    <Flex gap={6} align="center">
      <CellIcon name={rule.icon} />
      <span>{condition}</span>
    </Flex>
  );
}

function IconRuleForm({ rule, columns, onSave }: RuleFormProps<IconRule>) {
  const [column, setColumn] = useState(rule?.column);
  const [start, setStart] = useState(SINGLE);
  const [operator, setOperator] = useState(
    rule?.operator ?? Comparator.GreaterThan,
  );
  const [target, setTarget] = useState<string | number | undefined>(
    rule?.targetValue,
  );
  const [left, setLeft] = useState<number | undefined>(rule?.targetValueLeft);
  const [right, setRight] = useState<number | undefined>(
    rule?.targetValueRight,
  );
  const [icon, setIcon] = useState<CellIconName>(rule?.icon ?? 'arrow-up');
  const [position, setPosition] = useState<CellIconPosition>(
    rule?.position ?? 'before',
  );

  const fromSet = start !== SINGLE;
  const ranged = RANGE.includes(operator);
  const valueless = NO_VALUE.includes(operator);
  const ready =
    !!column &&
    (fromSet ||
      valueless ||
      (ranged
        ? left !== undefined && right !== undefined
        : target !== undefined && target !== ''));

  const save = () => {
    if (!column) return;
    if (fromSet) {
      const set = ICON_SETS.find(s => s.id === start);
      onSave((set?.rules ?? []).map(r => ({ ...r, column, position })));
      return;
    }
    onSave([
      {
        column,
        operator,
        icon,
        position,
        ...(ranged ? { targetValueLeft: left, targetValueRight: right } : {}),
        ...(!ranged && !valueless
          ? {
              targetValue:
                TEXT.includes(operator) || Number.isNaN(Number(target))
                  ? String(target)
                  : Number(target),
            }
          : {}),
      },
    ]);
  };

  return (
    <Flex vertical gap="small">
      <Typography.Text strong>{t('Column')}</Typography.Text>
      <Select
        ariaLabel={t('Column')}
        options={columns}
        value={column}
        onChange={value => setColumn(value as string)}
      />
      {!rule && (
        <>
          <Typography.Text strong>{t('Start from')}</Typography.Text>
          <Select
            ariaLabel={t('Start from')}
            value={start}
            onChange={value => setStart(value as string)}
            options={[
              { value: SINGLE, label: t('One rule') },
              ...ICON_SETS.map(set => ({ value: set.id, label: set.label })),
            ]}
          />
        </>
      )}
      {fromSet ? (
        <Flex gap="small" align="center">
          {ICON_SETS.find(s => s.id === start)?.rules.map(r => (
            <CellIcon key={r.icon} name={r.icon} />
          ))}
          <Typography.Text type="secondary">
            {t('Adds one rule per icon; edit each to adjust its values.')}
          </Typography.Text>
        </Flex>
      ) : (
        <>
          <Typography.Text strong>{t('When the value is')}</Typography.Text>
          <Select
            ariaLabel={t('Condition')}
            options={OPERATORS}
            value={operator}
            onChange={value => setOperator(value as Comparator)}
            sortComparator={() => 0}
          />
          {ranged && (
            <Flex gap="small">
              <InputNumber
                aria-label={t('From')}
                placeholder={t('From')}
                value={left}
                onChange={value => setLeft((value as number) ?? undefined)}
              />
              <InputNumber
                aria-label={t('To')}
                placeholder={t('To')}
                value={right}
                onChange={value => setRight((value as number) ?? undefined)}
              />
            </Flex>
          )}
          {!ranged && !valueless && (
            <Input
              aria-label={t('Value')}
              placeholder={t('Value')}
              value={target ?? ''}
              onChange={e => setTarget(e.target.value)}
            />
          )}
          <Typography.Text strong>{t('Show')}</Typography.Text>
          <Select
            ariaLabel={t('Icon')}
            value={icon}
            onChange={value => setIcon(value as CellIconName)}
            sortComparator={() => 0}
            options={(Object.keys(CELL_ICONS) as CellIconName[]).map(name => ({
              value: name,
              label: (
                <Flex gap={8} align="center">
                  <CellIcon name={name} />
                  {CELL_ICONS[name].label}
                </Flex>
              ),
            }))}
          />
        </>
      )}
      <Radio.Group
        value={position}
        onChange={e => setPosition(e.target.value)}
        aria-label={t('Icon position')}
      >
        {POSITIONS.map(p => (
          <Radio key={p.value} value={p.value}>
            {p.label}
          </Radio>
        ))}
      </Radio.Group>
      <Flex justify="flex-end">
        <Button buttonStyle="primary" onClick={save} disabled={!ready}>
          {t('Apply')}
        </Button>
      </Flex>
    </Flex>
  );
}

/** Icons by rule on a chart's values (va04). */
export default function IconFormattingControl(
  props: { columns?: ColumnChoice[] } & Record<string, unknown>,
) {
  const columns = props.columns ?? [];
  return (
    <RuleListControl<IconRule>
      {...props}
      columns={columns}
      describe={rule => describeIconRule(rule, columns)}
      addLabel={t('Add icon rule')}
      Form={IconRuleForm}
    />
  );
}
