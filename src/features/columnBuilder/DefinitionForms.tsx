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
import type { ReactNode } from 'react';
import {
  Button,
  Flex,
  Input,
  InputNumber,
  Select,
  Typography,
} from '@superset-ui/core/components';
import {
  BinRange,
  BinsColumn,
  ColumnDefinition,
  Condition,
  ConditionalColumn,
  ConditionOperator,
  DatePart,
  DatePartColumn,
  DefinitionType,
  GroupsColumn,
  Output,
  Rule,
  Scalar,
  SourceColumn,
  TextColumn,
  TextOperation,
} from './types';

export interface FormProps<T extends ColumnDefinition> {
  value: T;
  onChange: (value: T) => void;
  columns: SourceColumn[];
}

const NUMERIC_TYPES = /INT|FLOAT|DOUBLE|REAL|NUMERIC|DECIMAL|NUMBER/i;

export const isNumericColumn = (column?: SourceColumn) =>
  Boolean(column?.type && NUMERIC_TYPES.test(column.type));

/** Typed text becomes a number when it is one ("12", "1.5"), else text. */
export function parseScalar(text: string): Scalar {
  const trimmed = text.trim();
  if (trimmed !== '' && Number.isFinite(Number(trimmed)))
    return Number(trimmed);
  return text;
}

const columnOptions = (columns: SourceColumn[]) =>
  columns.map(column => ({
    value: column.column_name,
    label: column.verbose_name || column.column_name,
  }));

export function ColumnSelect({
  columns,
  value,
  onChange,
  ariaLabel,
  header,
}: {
  columns: SourceColumn[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  header?: string;
}) {
  return (
    <Select
      ariaLabel={ariaLabel}
      header={header}
      options={columnOptions(columns)}
      value={value || null}
      onChange={next => onChange(String(next ?? ''))}
      placeholder={t('Choose a column')}
      showSearch
    />
  );
}

/**
 * One control in a sentence-like row ("[column] [operator] [value]"). Controls
 * share the row and wrap onto a new line only when the modal is narrow.
 */
function Cell({ children, grow = 1 }: { children: ReactNode; grow?: number }) {
  return (
    <Flex vertical flex={`${grow} 1 160px`}>
      {children}
    </Flex>
  );
}

/** A fixed-width row label ("If", "Then", "Otherwise"), never squeezed. */
function RowLabel({ children }: { children: ReactNode }) {
  return (
    <Flex flex="0 0 72px">
      <Typography.Text strong>{children}</Typography.Text>
    </Flex>
  );
}

// -- Conditional ---------------------------------------------------------------

const OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: '==', label: t('equals') },
  { value: '!=', label: t('does not equal') },
  { value: '>', label: t('is greater than') },
  { value: '>=', label: t('is at least') },
  { value: '<', label: t('is less than') },
  { value: '<=', label: t('is at most') },
  { value: 'in', label: t('is one of') },
  { value: 'not_in', label: t('is not one of') },
  { value: 'contains', label: t('contains') },
  { value: 'starts_with', label: t('starts with') },
  { value: 'ends_with', label: t('ends with') },
  { value: 'is_null', label: t('is empty') },
  { value: 'is_not_null', label: t('is not empty') },
];

function ConditionValue({
  condition,
  column,
  onChange,
}: {
  condition: Condition;
  column?: SourceColumn;
  onChange: (value: Scalar | Scalar[]) => void;
}) {
  const { operator } = condition;
  if (operator === 'is_null' || operator === 'is_not_null') return null;
  if (operator === 'in' || operator === 'not_in') {
    const values = Array.isArray(condition.value) ? condition.value : [];
    return (
      <Select
        ariaLabel={t('Values')}
        mode="multiple"
        allowNewOptions
        options={values.map(v => ({ value: String(v), label: String(v) }))}
        value={values.map(v => String(v))}
        onChange={next =>
          onChange(
            ((next as string[]) ?? []).map(v =>
              isNumericColumn(column) ? parseScalar(v) : v,
            ),
          )
        }
        placeholder={t('Type values, press Enter after each')}
      />
    );
  }
  if (
    isNumericColumn(column) &&
    !['contains', 'starts_with', 'ends_with'].includes(operator)
  ) {
    return (
      <InputNumber
        aria-label={t('Value')}
        value={typeof condition.value === 'number' ? condition.value : null}
        onChange={next => onChange(next ?? null)}
      />
    );
  }
  return (
    <Input
      aria-label={t('Value')}
      value={typeof condition.value === 'string' ? condition.value : ''}
      onChange={event => onChange(event.target.value)}
      placeholder={t('Value')}
    />
  );
}

function OutputInput({
  output,
  columns,
  onChange,
  label,
}: {
  output: Output | undefined;
  columns: SourceColumn[];
  onChange: (value: Output) => void;
  label: string;
}) {
  const isColumn = Boolean(output && typeof output === 'object');
  return (
    <Flex gap="small" align="center" wrap="wrap">
      <RowLabel>{label}</RowLabel>
      <Cell>
        <Select
          ariaLabel={t('Output kind')}
          options={[
            { value: 'value', label: t('the value') },
            { value: 'column', label: t('the column') },
          ]}
          value={isColumn ? 'column' : 'value'}
          onChange={kind =>
            onChange(
              kind === 'column'
                ? { column: columns[0]?.column_name ?? '' }
                : '',
            )
          }
        />
      </Cell>
      <Cell grow={2}>
        {isColumn ? (
          <ColumnSelect
            ariaLabel={t('Output column')}
            columns={columns}
            value={(output as { column: string }).column}
            onChange={column => onChange({ column })}
          />
        ) : (
          <Input
            aria-label={t('Output value')}
            value={
              output === null || output === undefined ? '' : String(output)
            }
            onChange={event => onChange(parseScalar(event.target.value))}
            placeholder={t('Result')}
          />
        )}
      </Cell>
    </Flex>
  );
}

/** "[label] [column] [operator] [value] Remove": one condition. */
export function ConditionRow({
  label,
  condition,
  columns,
  onChange,
  onRemove,
}: {
  label: string;
  condition: Condition;
  columns: SourceColumn[];
  onChange: (condition: Condition) => void;
  onRemove?: () => void;
}) {
  const column = columns.find(c => c.column_name === condition.column);
  return (
    <Flex gap="small" align="center" wrap="wrap">
      <RowLabel>{label}</RowLabel>
      <Cell grow={2}>
        <ColumnSelect
          ariaLabel={t('Condition column')}
          columns={columns}
          value={condition.column}
          onChange={next => onChange({ ...condition, column: next })}
        />
      </Cell>
      <Cell>
        <Select
          ariaLabel={t('Operator')}
          options={OPERATORS}
          value={condition.operator}
          onChange={operator =>
            onChange({
              ...condition,
              operator: operator as ConditionOperator,
              value: ['in', 'not_in'].includes(String(operator)) ? [] : '',
            })
          }
        />
      </Cell>
      <Cell grow={2}>
        <ConditionValue
          condition={condition}
          column={column}
          onChange={next => onChange({ ...condition, value: next })}
        />
      </Cell>
      {onRemove && (
        <Button buttonStyle="link" onClick={onRemove}>
          {t('Remove')}
        </Button>
      )}
    </Flex>
  );
}

export function ConditionalForm({
  value,
  onChange,
  columns,
}: FormProps<ConditionalColumn>) {
  const updateRule = (index: number, rule: Rule) =>
    onChange({
      ...value,
      rules: value.rules.map((r, i) => (i === index ? rule : r)),
    });
  const emptyCondition = (): Condition => ({
    column: columns[0]?.column_name ?? '',
    operator: '==',
    value: '',
  });

  return (
    <Flex vertical gap="middle">
      {value.rules.map((rule, ruleIndex) => (
        <Flex key={ruleIndex} vertical gap="small">
          {rule.conditions.map((condition, condIndex) => {
            const updateCondition = (next: Condition) =>
              updateRule(ruleIndex, {
                ...rule,
                conditions: rule.conditions.map((c, i) =>
                  i === condIndex ? next : c,
                ),
              });
            return (
              <ConditionRow
                key={condIndex}
                label={
                  condIndex > 0
                    ? t('and')
                    : ruleIndex === 0
                      ? t('If')
                      : t('Else if')
                }
                condition={condition}
                columns={columns}
                onChange={updateCondition}
                onRemove={
                  rule.conditions.length > 1
                    ? () =>
                        updateRule(ruleIndex, {
                          ...rule,
                          conditions: rule.conditions.filter(
                            (_, i) => i !== condIndex,
                          ),
                        })
                    : undefined
                }
              />
            );
          })}
          <Flex gap="small">
            <Button
              buttonStyle="link"
              onClick={() =>
                updateRule(ruleIndex, {
                  ...rule,
                  conditions: [...rule.conditions, emptyCondition()],
                })
              }
            >
              {t('+ And condition')}
            </Button>
            {value.rules.length > 1 && (
              <Button
                buttonStyle="link"
                onClick={() =>
                  onChange({
                    ...value,
                    rules: value.rules.filter((_, i) => i !== ruleIndex),
                  })
                }
              >
                {t('Remove rule')}
              </Button>
            )}
          </Flex>
          <OutputInput
            label={t('Then')}
            output={rule.output}
            columns={columns}
            onChange={output => updateRule(ruleIndex, { ...rule, output })}
          />
        </Flex>
      ))}
      <Button
        buttonStyle="secondary"
        onClick={() =>
          onChange({
            ...value,
            rules: [
              ...value.rules,
              { conditions: [emptyCondition()], output: '' },
            ],
          })
        }
      >
        {t('Add rule')}
      </Button>
      <OutputInput
        label={t('Otherwise')}
        output={value.otherwise ?? null}
        columns={columns}
        onChange={otherwise => onChange({ ...value, otherwise })}
      />
    </Flex>
  );
}

// -- Bins -----------------------------------------------------------------------

export function BinsForm({ value, onChange, columns }: FormProps<BinsColumn>) {
  const numeric = columns.filter(isNumericColumn);
  const mode = value.ranges ? 'ranges' : 'size';
  const updateRange = (index: number, range: BinRange) =>
    onChange({
      ...value,
      ranges: (value.ranges ?? []).map((r, i) => (i === index ? range : r)),
    });
  return (
    <Flex vertical gap="middle">
      <ColumnSelect
        ariaLabel={t('Column to bin')}
        header={t('Number column')}
        columns={numeric.length ? numeric : columns}
        value={value.column}
        onChange={column => onChange({ ...value, column })}
      />
      <Select
        ariaLabel={t('Bin type')}
        header={t('Bins')}
        options={[
          { value: 'size', label: t('Equal size') },
          { value: 'ranges', label: t('Named ranges') },
        ]}
        value={mode}
        onChange={next =>
          onChange(
            next === 'size'
              ? { ...value, size: 100, ranges: null }
              : {
                  ...value,
                  size: null,
                  ranges: [
                    { label: t('Low'), max: 100 },
                    { label: t('High'), min: 100 },
                  ],
                },
          )
        }
      />
      {mode === 'size' ? (
        <Flex gap="small" align="center">
          <Typography.Text>{t('Bin size')}</Typography.Text>
          <InputNumber
            aria-label={t('Bin size')}
            min={0}
            value={value.size ?? null}
            onChange={size => onChange({ ...value, size: size ?? null })}
          />
          <Typography.Text type="secondary">
            {t('Each value becomes the start of its bin, e.g. 1234 → 1200')}
          </Typography.Text>
        </Flex>
      ) : (
        <Flex vertical gap="small">
          {(value.ranges ?? []).map((range, index) => (
            <Flex key={index} gap="small" align="center" wrap="wrap">
              <Cell>
                <Input
                  aria-label={t('Range label')}
                  value={range.label}
                  onChange={event =>
                    updateRange(index, { ...range, label: event.target.value })
                  }
                  placeholder={t('Label')}
                />
              </Cell>
              <Typography.Text>{t('from')}</Typography.Text>
              <InputNumber
                aria-label={t('Range minimum')}
                value={range.min ?? null}
                onChange={min =>
                  updateRange(index, { ...range, min: min ?? null })
                }
                placeholder={t('no minimum')}
              />
              <Typography.Text>{t('up to (not including)')}</Typography.Text>
              <InputNumber
                aria-label={t('Range maximum')}
                value={range.max ?? null}
                onChange={max =>
                  updateRange(index, { ...range, max: max ?? null })
                }
                placeholder={t('no maximum')}
              />
              <Button
                buttonStyle="link"
                onClick={() =>
                  onChange({
                    ...value,
                    ranges: (value.ranges ?? []).filter((_, i) => i !== index),
                  })
                }
              >
                {t('Remove')}
              </Button>
            </Flex>
          ))}
          <Button
            buttonStyle="secondary"
            onClick={() =>
              onChange({
                ...value,
                ranges: [
                  ...(value.ranges ?? []),
                  { label: '', min: null, max: null },
                ],
              })
            }
          >
            {t('Add range')}
          </Button>
          <Input
            aria-label={t('Label for everything else')}
            value={value.otherwise ?? ''}
            onChange={event =>
              onChange({ ...value, otherwise: event.target.value || null })
            }
            placeholder={t('Label for values outside every range (optional)')}
          />
        </Flex>
      )}
    </Flex>
  );
}

// -- Groups ---------------------------------------------------------------------

export function GroupsForm({
  value,
  onChange,
  columns,
}: FormProps<GroupsColumn>) {
  const column = columns.find(c => c.column_name === value.column);
  return (
    <Flex vertical gap="middle">
      <ColumnSelect
        ariaLabel={t('Column to group')}
        header={t('Column')}
        columns={columns}
        value={value.column}
        onChange={next => onChange({ ...value, column: next })}
      />
      {value.groups.map((group, index) => (
        <Flex key={index} gap="small" align="center" wrap="wrap">
          <Cell>
            <Input
              aria-label={t('Group name')}
              value={group.label}
              onChange={event =>
                onChange({
                  ...value,
                  groups: value.groups.map((g, i) =>
                    i === index ? { ...g, label: event.target.value } : g,
                  ),
                })
              }
              placeholder={t('Group name')}
            />
          </Cell>
          <Cell grow={3}>
            <Select
              ariaLabel={t('Values in this group')}
              mode="multiple"
              allowNewOptions
              options={group.values.map(v => ({
                value: String(v),
                label: String(v),
              }))}
              value={group.values.map(v => String(v))}
              onChange={next =>
                onChange({
                  ...value,
                  groups: value.groups.map((g, i) =>
                    i === index
                      ? {
                          ...g,
                          values: ((next as string[]) ?? []).map(v =>
                            isNumericColumn(column) ? parseScalar(v) : v,
                          ),
                        }
                      : g,
                  ),
                })
              }
              placeholder={t('Type values, press Enter after each')}
            />
          </Cell>
          {value.groups.length > 1 && (
            <Button
              buttonStyle="link"
              onClick={() =>
                onChange({
                  ...value,
                  groups: value.groups.filter((_, i) => i !== index),
                })
              }
            >
              {t('Remove')}
            </Button>
          )}
        </Flex>
      ))}
      <Button
        buttonStyle="secondary"
        onClick={() =>
          onChange({
            ...value,
            groups: [...value.groups, { label: '', values: [] }],
          })
        }
      >
        {t('Add group')}
      </Button>
      <Input
        aria-label={t('Name for other values')}
        value={value.otherwise ?? ''}
        onChange={event =>
          onChange({ ...value, otherwise: event.target.value || null })
        }
        placeholder={t(
          'Name for all other values (leave empty to keep them as they are)',
        )}
      />
    </Flex>
  );
}

// -- Date parts -----------------------------------------------------------------

const DATE_PARTS: { value: DatePart; label: string }[] = [
  { value: 'year', label: t('Year') },
  { value: 'quarter', label: t('Quarter') },
  { value: 'month', label: t('Month number') },
  { value: 'month_name', label: t('Month name') },
  { value: 'day', label: t('Day of month') },
  { value: 'weekday', label: t('Day of week (Monday = 1)') },
  { value: 'weekday_name', label: t('Day name') },
  { value: 'hour', label: t('Hour') },
  { value: 'fiscal_year', label: t('Fiscal year') },
  { value: 'fiscal_quarter', label: t('Fiscal quarter') },
];

const MONTHS = [
  t('January'),
  t('February'),
  t('March'),
  t('April'),
  t('May'),
  t('June'),
  t('July'),
  t('August'),
  t('September'),
  t('October'),
  t('November'),
  t('December'),
];

export function DatePartForm({
  value,
  onChange,
  columns,
}: FormProps<DatePartColumn>) {
  const dates = columns.filter(c => c.is_dttm);
  const fiscal =
    value.part === 'fiscal_year' || value.part === 'fiscal_quarter';
  return (
    <Flex vertical gap="middle">
      <ColumnSelect
        ariaLabel={t('Date column')}
        header={t('Date column')}
        columns={dates.length ? dates : columns}
        value={value.column}
        onChange={column => onChange({ ...value, column })}
      />
      <Select
        ariaLabel={t('Date part')}
        header={t('Extract')}
        options={DATE_PARTS}
        value={value.part}
        onChange={part => onChange({ ...value, part: part as DatePart })}
      />
      {fiscal && (
        <Select
          ariaLabel={t('Fiscal year starts in')}
          header={t('Fiscal year starts in')}
          options={MONTHS.map((label, index) => ({ value: index + 1, label }))}
          value={value.fiscal_year_start_month ?? 1}
          onChange={month =>
            onChange({ ...value, fiscal_year_start_month: Number(month) })
          }
          helperText={t('The fiscal year is named after the year it ends in.')}
        />
      )}
    </Flex>
  );
}

// -- Text -----------------------------------------------------------------------

const TEXT_OPERATIONS: { value: TextOperation; label: string }[] = [
  { value: 'upper', label: t('UPPERCASE') },
  { value: 'lower', label: t('lowercase') },
  { value: 'trim', label: t('Trim spaces') },
  { value: 'length', label: t('Length') },
  { value: 'left', label: t('First characters') },
  { value: 'substring', label: t('Characters from a position') },
  { value: 'replace', label: t('Replace text') },
  { value: 'concat', label: t('Join with other text or columns') },
  { value: 'split_part', label: t('Split and take a part') },
];

const TEXT_DEFAULTS: Record<TextOperation, Partial<TextColumn>> = {
  upper: {},
  lower: {},
  trim: {},
  length: {},
  left: { count: 3 },
  substring: { start: 1, count: 3 },
  replace: { find: '', replace_with: '' },
  concat: { values: [' '] },
  split_part: { delimiter: ' ', part: 1 },
};

export function TextForm({ value, onChange, columns }: FormProps<TextColumn>) {
  const op = value.operation;
  return (
    <Flex vertical gap="middle">
      <ColumnSelect
        ariaLabel={t('Text column')}
        header={t('Column')}
        columns={columns}
        value={value.column}
        onChange={column => onChange({ ...value, column })}
      />
      <Select
        ariaLabel={t('Text operation')}
        header={t('Operation')}
        options={TEXT_OPERATIONS}
        value={op}
        onChange={operation =>
          onChange({
            type: 'text',
            column: value.column,
            operation: operation as TextOperation,
            ...TEXT_DEFAULTS[operation as TextOperation],
          })
        }
      />
      {(op === 'left' || op === 'substring') && (
        <Flex gap="small" align="center">
          {op === 'substring' && (
            <>
              <Typography.Text>{t('Start at character')}</Typography.Text>
              <InputNumber
                aria-label={t('Start position')}
                min={1}
                value={value.start ?? 1}
                onChange={start => onChange({ ...value, start: start ?? 1 })}
              />
            </>
          )}
          <Typography.Text>{t('Number of characters')}</Typography.Text>
          <InputNumber
            aria-label={t('Number of characters')}
            min={1}
            value={value.count ?? 1}
            onChange={count => onChange({ ...value, count: count ?? 1 })}
          />
        </Flex>
      )}
      {op === 'replace' && (
        <Flex gap="small" align="center">
          <Input
            aria-label={t('Find')}
            value={value.find ?? ''}
            onChange={event => onChange({ ...value, find: event.target.value })}
            placeholder={t('Find')}
          />
          <Input
            aria-label={t('Replace with')}
            value={value.replace_with ?? ''}
            onChange={event =>
              onChange({ ...value, replace_with: event.target.value })
            }
            placeholder={t('Replace with')}
          />
        </Flex>
      )}
      {op === 'split_part' && (
        <Flex gap="small" align="center">
          <Input
            aria-label={t('Delimiter')}
            value={value.delimiter ?? ''}
            onChange={event =>
              onChange({ ...value, delimiter: event.target.value })
            }
            placeholder={t('Delimiter, e.g. a space or -')}
          />
          <Typography.Text>{t('Part number')}</Typography.Text>
          <InputNumber
            aria-label={t('Part number')}
            min={1}
            value={value.part ?? 1}
            onChange={part => onChange({ ...value, part: part ?? 1 })}
          />
        </Flex>
      )}
      {op === 'concat' && (
        <Flex vertical gap="small">
          {(value.values ?? []).map((item, index) => {
            const update = (next: TextColumn['values']) =>
              onChange({ ...value, values: next });
            const items = value.values ?? [];
            return (
              <Flex key={index} gap="small" align="center">
                <Typography.Text>{t('then')}</Typography.Text>
                {typeof item === 'object' ? (
                  <ColumnSelect
                    ariaLabel={t('Column to join')}
                    columns={columns}
                    value={item.column}
                    onChange={column =>
                      update(
                        items.map((v, i) => (i === index ? { column } : v)),
                      )
                    }
                  />
                ) : (
                  <Input
                    aria-label={t('Text to join')}
                    value={item}
                    onChange={event =>
                      update(
                        items.map((v, i) =>
                          i === index ? event.target.value : v,
                        ),
                      )
                    }
                    placeholder={t('Text, e.g. ", "')}
                  />
                )}
                <Button
                  buttonStyle="link"
                  onClick={() => update(items.filter((_, i) => i !== index))}
                >
                  {t('Remove')}
                </Button>
              </Flex>
            );
          })}
          <Flex gap="small">
            <Button
              buttonStyle="secondary"
              onClick={() =>
                onChange({ ...value, values: [...(value.values ?? []), ' '] })
              }
            >
              {t('Add text')}
            </Button>
            <Button
              buttonStyle="secondary"
              onClick={() =>
                onChange({
                  ...value,
                  values: [
                    ...(value.values ?? []),
                    { column: columns[0]?.column_name ?? '' },
                  ],
                })
              }
            >
              {t('Add column')}
            </Button>
          </Flex>
        </Flex>
      )}
    </Flex>
  );
}

/** A sensible starting definition when the user picks a column type. */
export function starterDefinition(
  type: DefinitionType,
  columns: SourceColumn[],
): ColumnDefinition {
  const first = columns[0]?.column_name ?? '';
  const firstText =
    columns.find(c => !c.is_dttm && !isNumericColumn(c))?.column_name ?? first;
  const firstNumeric = columns.find(isNumericColumn)?.column_name ?? first;
  const firstDate = columns.find(c => c.is_dttm)?.column_name ?? first;
  switch (type) {
    case 'conditional':
      return {
        type,
        rules: [
          {
            conditions: [{ column: firstText, operator: '==', value: '' }],
            output: '',
          },
        ],
        otherwise: null,
      };
    case 'bins':
      return {
        type,
        column: firstNumeric,
        size: 100,
        ranges: null,
        otherwise: null,
      };
    case 'groups':
      return {
        type,
        column: first,
        groups: [{ label: '', values: [] }],
        otherwise: null,
      };
    case 'date_part':
      return {
        type,
        column: firstDate,
        part: 'year',
        fiscal_year_start_month: 1,
      };
    case 'formula':
      return { type, formula: '' };
    default:
      return { type: 'text', operation: 'upper', column: first };
  }
}
