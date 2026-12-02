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
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { t } from '@apache-superset/core/translation';
import {
  AsyncSelect,
  Button,
  Checkbox,
  Flex,
  Input,
  InputNumber,
  Radio,
  Select,
  Typography,
  Slider,
  Switch,
} from '@superset-ui/core/components';
import {
  ConditionRow,
  parseScalar,
} from 'src/features/columnBuilder/DefinitionForms';
import { DefinitionEditor } from 'src/features/columnBuilder/DefinitionEditor';
import type { Condition, Scalar } from 'src/features/columnBuilder/types';
import { loadDataset, loadDatasetOptions, previewRecipe } from './api';
import { toSourceColumns } from './steps';
import {
  Aggregation,
  PreviewColumn,
  SortKey,
  Step,
  StepOf,
  TargetType,
} from './types';

interface FormProps<T extends Step['type']> {
  step: StepOf<T>;
  onChange: (step: StepOf<T>) => void;
  columns: PreviewColumn[];
}

const options = (columns: PreviewColumn[]) =>
  columns.map(column => ({ value: column.name, label: column.name }));

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Flex vertical gap="small" flex="1 1 200px">
      <Typography.Text strong>{label}</Typography.Text>
      {children}
    </Flex>
  );
}

function ColumnPicker({
  label,
  columns,
  value,
  onChange,
}: {
  label: string;
  columns: PreviewColumn[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <Select
        ariaLabel={label}
        options={options(columns)}
        value={value || null}
        onChange={next => onChange(String(next ?? ''))}
        showSearch
      />
    </Field>
  );
}

function ColumnsPicker({
  label,
  columns,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  columns: PreviewColumn[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <Select
        ariaLabel={label}
        mode="multiple"
        options={options(columns)}
        value={value}
        onChange={next => onChange((next as string[]) ?? [])}
        placeholder={placeholder}
      />
    </Field>
  );
}

function ScalarInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Scalar;
  onChange: (value: Scalar) => void;
}) {
  return (
    <Field label={label}>
      <Input
        aria-label={label}
        value={value === null || value === undefined ? '' : String(value)}
        onChange={event => onChange(parseScalar(event.target.value))}
      />
    </Field>
  );
}

function SortKeys({
  keys,
  columns,
  onChange,
}: {
  keys: SortKey[];
  columns: PreviewColumn[];
  onChange: (keys: SortKey[]) => void;
}) {
  return (
    <Flex vertical gap="small">
      <Typography.Text strong>{t('Order by')}</Typography.Text>
      {keys.map((key, index) => (
        <Flex key={index} gap="small" align="center">
          <Flex flex="2">
            <Select
              ariaLabel={t('Order column')}
              options={options(columns)}
              value={key.column || null}
              onChange={column =>
                onChange(
                  keys.map((k, i) =>
                    i === index ? { ...k, column: String(column) } : k,
                  ),
                )
              }
              showSearch
            />
          </Flex>
          <Radio.Group
            optionType="button"
            options={[
              { value: false, label: t('Ascending') },
              { value: true, label: t('Descending') },
            ]}
            value={Boolean(key.descending)}
            onChange={event =>
              onChange(
                keys.map((k, i) =>
                  i === index ? { ...k, descending: event.target.value } : k,
                ),
              )
            }
          />
          {keys.length > 1 && (
            <Button
              buttonStyle="link"
              onClick={() => onChange(keys.filter((_, i) => i !== index))}
            >
              {t('Remove')}
            </Button>
          )}
        </Flex>
      ))}
      <Flex>
        <Button
          buttonStyle="link"
          onClick={() =>
            onChange([...keys, { column: columns[0]?.name ?? '' }])
          }
        >
          {t('+ Then by')}
        </Button>
      </Flex>
    </Flex>
  );
}

// -- columns ---------------------------------------------------------------------

function ChooseColumnsForm({
  step,
  onChange,
  columns,
}: FormProps<'choose_columns'>) {
  return (
    <ColumnsPicker
      label={t('Columns to keep')}
      columns={columns}
      value={step.columns}
      onChange={next => onChange({ ...step, columns: next })}
    />
  );
}

function RenameColumnsForm({
  step,
  onChange,
  columns,
}: FormProps<'rename_columns'>) {
  return (
    <Flex vertical gap="small">
      <Typography.Text type="secondary">
        {t('Type a new name next to the columns to rename.')}
      </Typography.Text>
      {columns.map(column => (
        <Flex key={column.name} gap="small" align="center">
          <Flex flex="1">
            <Typography.Text>{column.name}</Typography.Text>
          </Flex>
          <Flex flex="2">
            <Input
              aria-label={t('New name for %s', column.name)}
              placeholder={column.name}
              value={step.renames[column.name] ?? ''}
              onChange={event => {
                const renames = { ...step.renames };
                if (event.target.value) {
                  renames[column.name] = event.target.value;
                } else {
                  delete renames[column.name];
                }
                onChange({ ...step, renames });
              }}
            />
          </Flex>
        </Flex>
      ))}
    </Flex>
  );
}

const TARGET_TYPES: { value: TargetType; label: string }[] = [
  { value: 'STRING', label: t('Text') },
  { value: 'INTEGER', label: t('Whole number') },
  { value: 'FLOAT', label: t('Decimal number') },
  { value: 'BOOLEAN', label: t('True/false') },
  { value: 'DATE', label: t('Date') },
  { value: 'TIMESTAMP', label: t('Date and time') },
];

function ChangeTypeForm({ step, onChange, columns }: FormProps<'change_type'>) {
  return (
    <Flex gap="middle" wrap="wrap">
      <ColumnPicker
        label={t('Column')}
        columns={columns}
        value={step.column}
        onChange={column => onChange({ ...step, column })}
      />
      <Field label={t('New type')}>
        <Select
          ariaLabel={t('New type')}
          options={TARGET_TYPES}
          value={step.to}
          onChange={to => onChange({ ...step, to: to as TargetType })}
        />
      </Field>
    </Flex>
  );
}

function AddColumnForm({ step, onChange, columns }: FormProps<'add_column'>) {
  return (
    <Flex vertical gap="middle">
      <Field label={t('New column name')}>
        <Input
          aria-label={t('New column name')}
          value={step.name}
          onChange={event => onChange({ ...step, name: event.target.value })}
          placeholder={t('e.g. deal_band')}
        />
      </Field>
      <DefinitionEditor
        definition={step.definition}
        columns={toSourceColumns(columns)}
        onChange={definition => onChange({ ...step, definition })}
      />
    </Flex>
  );
}

// -- rows --------------------------------------------------------------------------

function FilterRowsForm({ step, onChange, columns }: FormProps<'filter_rows'>) {
  const sourceColumns = toSourceColumns(columns);
  const update = (index: number, condition: Condition | null) =>
    onChange({
      ...step,
      conditions:
        condition === null
          ? step.conditions.filter((_, i) => i !== index)
          : step.conditions.map((c, i) => (i === index ? condition : c)),
    });
  return (
    <Flex vertical gap="small">
      <Radio.Group
        aria-label={t('Match')}
        optionType="button"
        options={[
          { value: 'all', label: t('Match all conditions') },
          { value: 'any', label: t('Match any condition') },
        ]}
        value={step.match ?? 'all'}
        onChange={event => onChange({ ...step, match: event.target.value })}
      />
      {step.conditions.map((condition, index) => (
        <ConditionRow
          key={index}
          label={
            index === 0
              ? t('Keep if')
              : step.match === 'any'
                ? t('or')
                : t('and')
          }
          condition={condition}
          columns={sourceColumns}
          onChange={next => update(index, next)}
          onRemove={
            step.conditions.length > 1 ? () => update(index, null) : undefined
          }
        />
      ))}
      <Flex>
        <Button
          buttonStyle="link"
          onClick={() =>
            onChange({
              ...step,
              conditions: [
                ...step.conditions,
                { column: columns[0]?.name ?? '', operator: '==', value: '' },
              ],
            })
          }
        >
          {t('+ Add condition')}
        </Button>
      </Flex>
    </Flex>
  );
}

function RemoveDuplicatesForm({
  step,
  onChange,
  columns,
}: FormProps<'remove_duplicates'>) {
  return (
    <ColumnsPicker
      label={t('Rows are duplicates when these columns match')}
      columns={columns}
      value={step.columns}
      onChange={next => onChange({ ...step, columns: next })}
      placeholder={t('All columns')}
    />
  );
}

function KeepRowsForm({ step, onChange, columns }: FormProps<'keep_rows'>) {
  return (
    <Flex vertical gap="middle">
      <Flex gap="middle" wrap="wrap">
        <Field label={t('Keep')}>
          <Radio.Group
            optionType="button"
            options={[
              { value: 'top', label: t('Top rows') },
              { value: 'bottom', label: t('Bottom rows') },
            ]}
            value={step.position ?? 'top'}
            onChange={event =>
              onChange({ ...step, position: event.target.value })
            }
          />
        </Field>
        <Field label={t('Number of rows')}>
          <InputNumber
            aria-label={t('Number of rows')}
            min={1}
            value={step.count}
            onChange={count => onChange({ ...step, count: Number(count ?? 1) })}
          />
        </Field>
      </Flex>
      <SortKeys
        keys={step.order_by}
        columns={columns}
        onChange={order_by => onChange({ ...step, order_by })}
      />
    </Flex>
  );
}

// -- values ------------------------------------------------------------------------

function ReplaceValuesForm({
  step,
  onChange,
  columns,
}: FormProps<'replace_values'>) {
  return (
    <Flex gap="middle" wrap="wrap">
      <ColumnPicker
        label={t('Column')}
        columns={columns}
        value={step.column}
        onChange={column => onChange({ ...step, column })}
      />
      <ScalarInput
        label={t('Value to find')}
        value={step.find}
        onChange={find => onChange({ ...step, find })}
      />
      <ScalarInput
        label={t('Replace with')}
        value={step.replace_with}
        onChange={replace_with => onChange({ ...step, replace_with })}
      />
    </Flex>
  );
}

function ReplaceNullsForm({
  step,
  onChange,
  columns,
}: FormProps<'replace_nulls'>) {
  return (
    <Flex gap="middle" wrap="wrap">
      <ColumnPicker
        label={t('Column')}
        columns={columns}
        value={step.column}
        onChange={column => onChange({ ...step, column })}
      />
      <ScalarInput
        label={t('Value for empty cells')}
        value={step.value}
        onChange={value => onChange({ ...step, value })}
      />
    </Flex>
  );
}

function TransformTextForm({
  step,
  onChange,
  columns,
}: FormProps<'transform_text'>) {
  return (
    <Flex vertical gap="middle">
      <Radio.Group
        aria-label={t('Text operation')}
        optionType="button"
        options={[
          { value: 'trim', label: t('Trim spaces') },
          { value: 'upper', label: t('UPPER CASE') },
          { value: 'lower', label: t('lower case') },
        ]}
        value={step.operation}
        onChange={event => onChange({ ...step, operation: event.target.value })}
      />
      <ColumnsPicker
        label={t('Columns')}
        columns={columns.filter(column => column.type === 'STRING')}
        value={step.columns}
        onChange={next => onChange({ ...step, columns: next })}
      />
    </Flex>
  );
}

function FillForm({ step, onChange, columns }: FormProps<'fill'>) {
  return (
    <Flex vertical gap="middle">
      <Flex gap="middle" wrap="wrap">
        <ColumnPicker
          label={t('Column to fill')}
          columns={columns}
          value={step.column}
          onChange={column => onChange({ ...step, column })}
        />
        <Field label={t('Direction')}>
          <Radio.Group
            optionType="button"
            options={[
              { value: 'down', label: t('Down') },
              { value: 'up', label: t('Up') },
            ]}
            value={step.direction ?? 'down'}
            onChange={event =>
              onChange({ ...step, direction: event.target.value })
            }
          />
        </Field>
      </Flex>
      <SortKeys
        keys={step.order_by}
        columns={columns}
        onChange={order_by => onChange({ ...step, order_by })}
      />
    </Flex>
  );
}

// -- shape -------------------------------------------------------------------------

const AGGREGATIONS: { value: Aggregation['function']; label: string }[] = [
  { value: 'sum', label: t('Sum') },
  { value: 'avg', label: t('Average') },
  { value: 'min', label: t('Minimum') },
  { value: 'max', label: t('Maximum') },
  { value: 'count', label: t('Count rows') },
  { value: 'count_distinct', label: t('Count distinct') },
];

function GroupByForm({ step, onChange, columns }: FormProps<'group_by'>) {
  const update = (index: number, next: Aggregation | null) =>
    onChange({
      ...step,
      aggregations:
        next === null
          ? step.aggregations.filter((_, i) => i !== index)
          : step.aggregations.map((a, i) => (i === index ? next : a)),
    });
  return (
    <Flex vertical gap="middle">
      <ColumnsPicker
        label={t('Group by')}
        columns={columns}
        value={step.columns}
        onChange={next => onChange({ ...step, columns: next })}
        placeholder={t('No columns: one row for everything')}
      />
      <Typography.Text strong>{t('New columns')}</Typography.Text>
      {step.aggregations.map((aggregation, index) => (
        <Flex key={index} gap="small" align="center" wrap="wrap">
          <Flex flex="1 1 140px">
            <Input
              aria-label={t('New column name')}
              value={aggregation.name}
              onChange={event =>
                update(index, { ...aggregation, name: event.target.value })
              }
            />
          </Flex>
          <Typography.Text>=</Typography.Text>
          <Flex flex="1 1 140px">
            <Select
              ariaLabel={t('Operation')}
              options={AGGREGATIONS}
              value={aggregation.function}
              onChange={fn =>
                update(index, {
                  ...aggregation,
                  function: fn as Aggregation['function'],
                  column:
                    fn === 'count'
                      ? null
                      : (aggregation.column ?? columns[0]?.name),
                })
              }
            />
          </Flex>
          {aggregation.function !== 'count' && (
            <Flex flex="2 1 160px">
              <Select
                ariaLabel={t('Aggregated column')}
                options={options(columns)}
                value={aggregation.column || null}
                onChange={column =>
                  update(index, { ...aggregation, column: String(column) })
                }
                showSearch
              />
            </Flex>
          )}
          {step.aggregations.length > 1 && (
            <Button buttonStyle="link" onClick={() => update(index, null)}>
              {t('Remove')}
            </Button>
          )}
        </Flex>
      ))}
      <Flex>
        <Button
          buttonStyle="link"
          onClick={() =>
            onChange({
              ...step,
              aggregations: [
                ...step.aggregations,
                {
                  function: 'sum',
                  column: columns[0]?.name,
                  name: `value_${step.aggregations.length + 1}`,
                },
              ],
            })
          }
        >
          {t('+ Add aggregation')}
        </Button>
      </Flex>
    </Flex>
  );
}

function UnpivotForm({ step, onChange, columns }: FormProps<'unpivot'>) {
  return (
    <Flex vertical gap="middle">
      <ColumnsPicker
        label={t('Columns to turn into rows')}
        columns={columns}
        value={step.columns}
        onChange={next => onChange({ ...step, columns: next })}
      />
      <Flex gap="middle" wrap="wrap">
        <Field label={t('Name column')}>
          <Input
            aria-label={t('Name column')}
            value={step.name_column ?? ''}
            onChange={event =>
              onChange({ ...step, name_column: event.target.value })
            }
          />
        </Field>
        <Field label={t('Value column')}>
          <Input
            aria-label={t('Value column')}
            value={step.value_column ?? ''}
            onChange={event =>
              onChange({ ...step, value_column: event.target.value })
            }
          />
        </Field>
      </Flex>
    </Flex>
  );
}

function PivotForm({ step, onChange, columns }: FormProps<'pivot'>) {
  const type = columns.find(column => column.name === step.column)?.type;
  const numeric = type === 'INTEGER' || type === 'FLOAT';
  return (
    <Flex vertical gap="middle">
      <Flex gap="middle" wrap="wrap">
        <ColumnPicker
          label={t('Column whose values become columns')}
          columns={columns}
          value={step.column}
          onChange={column => onChange({ ...step, column })}
        />
        <ColumnPicker
          label={t('Values column')}
          columns={columns}
          value={step.value_column}
          onChange={value_column => onChange({ ...step, value_column })}
        />
        <Field label={t('Aggregate with')}>
          <Select
            ariaLabel={t('Aggregate with')}
            options={AGGREGATIONS.filter(a => a.value !== 'count_distinct')}
            value={step.function ?? 'sum'}
            onChange={fn =>
              onChange({ ...step, function: fn as StepOf<'pivot'>['function'] })
            }
          />
        </Field>
      </Flex>
      <Field label={t('Values to turn into columns')}>
        <Select
          ariaLabel={t('Pivot values')}
          mode="multiple"
          allowNewOptions
          options={step.values.map(v => ({
            value: String(v),
            label: String(v),
          }))}
          value={step.values.map(String)}
          onChange={next =>
            onChange({
              ...step,
              values: ((next as string[]) ?? []).map(v =>
                numeric ? parseScalar(v) : v,
              ),
            })
          }
          placeholder={t('Type values, press Enter after each')}
        />
      </Field>
    </Flex>
  );
}

// -- combine -----------------------------------------------------------------------

function useDatasetColumns(datasetId: number) {
  const [loaded, setLoaded] = useState<{
    id: number;
    columns: PreviewColumn[];
  } | null>(null);
  useEffect(() => {
    if (!datasetId) return undefined;
    let live = true;
    previewRecipe({ dataset_id: datasetId, steps: [] }, undefined, 1)
      .then(
        result => live && setLoaded({ id: datasetId, columns: result.columns }),
      )
      .catch(() => live && setLoaded({ id: datasetId, columns: [] }));
    return () => {
      live = false;
    };
  }, [datasetId]);
  return loaded?.id === datasetId ? loaded.columns : [];
}

/** Fuzzy merge (dp17): match keys by similarity, like Power BI. */
function FuzzyOptions({
  step,
  onChange,
}: Pick<FormProps<'merge'>, 'step' | 'onChange'>) {
  const fuzzy = step.similarity_threshold != null;
  const allowed =
    step.on.length === 1 &&
    (step.how ?? 'left') !== 'right' &&
    step.how !== 'full';
  return (
    <Flex vertical gap={4} data-test="fuzzy-merge">
      <Flex gap="small" align="center">
        <Switch
          size="small"
          checked={fuzzy}
          disabled={!allowed && !fuzzy}
          aria-label={t('Use fuzzy matching')}
          onChange={on =>
            onChange({
              ...step,
              similarity_threshold: on ? 0.6 : null,
              ignore_case: on ? true : step.ignore_case,
            })
          }
        />
        <Typography.Text>{t('Use fuzzy matching')}</Typography.Text>
      </Flex>
      {!allowed && !fuzzy && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t(
            'Fuzzy matching works with one matching column and a left or inner join.',
          )}
        </Typography.Text>
      )}
      {fuzzy && (
        <Flex vertical gap={2}>
          <Flex justify="space-between">
            <Typography.Text>{t('Similarity threshold')}</Typography.Text>
            <Typography.Text strong>
              {Math.round((step.similarity_threshold ?? 0.6) * 100)}%
            </Typography.Text>
          </Flex>
          <Slider
            aria-label={t('Similarity threshold')}
            min={0.3}
            max={1}
            step={0.05}
            value={step.similarity_threshold ?? 0.6}
            onChange={(value: number) =>
              onChange({ ...step, similarity_threshold: value })
            }
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t(
              'Each row joins the most similar value at or above the threshold: 100% matches exact text only, around 60% allows a typo or two. Keys are matched when the recipe is previewed or saved.',
            )}
          </Typography.Text>
        </Flex>
      )}
    </Flex>
  );
}

function MergeForm({ step, onChange, columns }: FormProps<'merge'>) {
  // The picked dataset's name (a saved step only keeps its id).
  const [mergeName, setMergeName] = useState<string>();
  useEffect(() => {
    if (!step.dataset_id || mergeName) return;
    let live = true;
    loadDataset(step.dataset_id)
      .then(dataset => live && setMergeName(dataset.table_name))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [step.dataset_id, mergeName]);
  const other = useDatasetColumns(step.dataset_id);
  const keyNames = new Set(step.on.map(key => key.right));
  return (
    <Flex vertical gap="middle">
      <Flex gap="middle" wrap="wrap">
        <Field label={t('Dataset to merge')}>
          <AsyncSelect
            ariaLabel={t('Dataset to merge')}
            options={loadDatasetOptions}
            labelInValue
            value={
              step.dataset_id
                ? {
                    value: step.dataset_id,
                    label: mergeName ?? String(step.dataset_id),
                  }
                : undefined
            }
            onChange={value => {
              const picked = value as { value?: number; label?: ReactNode };
              setMergeName(
                typeof picked?.label === 'string' ? picked.label : undefined,
              );
              onChange({
                ...step,
                dataset_id: Number(picked?.value ?? value),
                on: step.on.map(key => ({ ...key, right: '' })),
                columns: null,
              });
            }}
          />
        </Field>
        <Field label={t('Join kind')}>
          <Select
            ariaLabel={t('Join kind')}
            options={[
              { value: 'left', label: t('Left outer (all rows here)') },
              { value: 'inner', label: t('Inner (only matching rows)') },
              { value: 'right', label: t('Right outer (all rows there)') },
              { value: 'full', label: t('Full outer (all rows)') },
            ]}
            value={step.how ?? 'left'}
            onChange={how =>
              onChange({ ...step, how: how as StepOf<'merge'>['how'] })
            }
          />
        </Field>
      </Flex>
      <Typography.Text strong>{t('Match rows where')}</Typography.Text>
      {step.on.map((key, index) => (
        <Flex key={index} gap="small" align="center">
          <Flex flex="1">
            <Select
              ariaLabel={t('Column here')}
              options={options(columns)}
              value={key.left || null}
              onChange={left =>
                onChange({
                  ...step,
                  on: step.on.map((k, i) =>
                    i === index ? { ...k, left: String(left) } : k,
                  ),
                })
              }
              showSearch
            />
          </Flex>
          <Typography.Text>=</Typography.Text>
          <Flex flex="1">
            <Select
              ariaLabel={t('Column there')}
              options={options(other)}
              value={key.right || null}
              onChange={right =>
                onChange({
                  ...step,
                  on: step.on.map((k, i) =>
                    i === index ? { ...k, right: String(right) } : k,
                  ),
                })
              }
              showSearch
            />
          </Flex>
          {step.on.length > 1 && (
            <Button
              buttonStyle="link"
              onClick={() =>
                onChange({ ...step, on: step.on.filter((_, i) => i !== index) })
              }
            >
              {t('Remove')}
            </Button>
          )}
        </Flex>
      ))}
      <Flex>
        <Button
          buttonStyle="link"
          onClick={() =>
            onChange({ ...step, on: [...step.on, { left: '', right: '' }] })
          }
        >
          {t('+ Add matching column')}
        </Button>
      </Flex>
      <Flex gap="large" wrap="wrap">
        <Checkbox
          checked={Boolean(step.ignore_case)}
          onChange={event =>
            onChange({ ...step, ignore_case: event.target.checked })
          }
        >
          {t('Ignore case and surrounding spaces')}
        </Checkbox>
        <Checkbox
          checked={Boolean(step.ignore_spaces)}
          onChange={event =>
            onChange({ ...step, ignore_spaces: event.target.checked })
          }
        >
          {t('Ignore all spaces')}
        </Checkbox>
      </Flex>
      <FuzzyOptions step={step} onChange={onChange} />
      <Flex gap="middle" wrap="wrap">
        <ColumnsPicker
          label={t('Columns to bring in')}
          columns={other.filter(column => !keyNames.has(column.name))}
          value={step.columns ?? []}
          onChange={next =>
            onChange({ ...step, columns: next.length ? next : null })
          }
          placeholder={t('All columns')}
        />
        <Field label={t('Prefix for new columns')}>
          <Input
            aria-label={t('Prefix for new columns')}
            value={step.prefix ?? ''}
            onChange={event =>
              onChange({ ...step, prefix: event.target.value })
            }
            placeholder={t('e.g. region_')}
          />
        </Field>
      </Flex>
    </Flex>
  );
}

function AppendForm({ step, onChange }: FormProps<'append'>) {
  return (
    <Field label={t('Datasets to append')}>
      <AsyncSelect
        ariaLabel={t('Datasets to append')}
        mode="multiple"
        options={loadDatasetOptions}
        value={step.dataset_ids}
        onChange={value =>
          onChange({
            ...step,
            dataset_ids: ((value as unknown[]) ?? []).map(item =>
              Number((item as { value?: number })?.value ?? item),
            ),
          })
        }
      />
      <Typography.Text type="secondary">
        {t(
          'Columns are matched by name; a column missing from a dataset is left empty.',
        )}
      </Typography.Text>
    </Field>
  );
}

/** The form for one step, chosen by its type. */
export function StepForm({
  step,
  onChange,
  columns,
}: {
  step: Step;
  onChange: (step: Step) => void;
  columns: PreviewColumn[];
}) {
  const props = { onChange, columns } as {
    onChange: (step: never) => void;
    columns: PreviewColumn[];
  };
  switch (step.type) {
    case 'choose_columns':
      return <ChooseColumnsForm {...props} step={step} />;
    case 'rename_columns':
      return <RenameColumnsForm {...props} step={step} />;
    case 'change_type':
      return <ChangeTypeForm {...props} step={step} />;
    case 'add_column':
      return <AddColumnForm {...props} step={step} />;
    case 'filter_rows':
      return <FilterRowsForm {...props} step={step} />;
    case 'remove_duplicates':
      return <RemoveDuplicatesForm {...props} step={step} />;
    case 'keep_rows':
      return <KeepRowsForm {...props} step={step} />;
    case 'replace_values':
      return <ReplaceValuesForm {...props} step={step} />;
    case 'replace_nulls':
      return <ReplaceNullsForm {...props} step={step} />;
    case 'transform_text':
      return <TransformTextForm {...props} step={step} />;
    case 'fill':
      return <FillForm {...props} step={step} />;
    case 'group_by':
      return <GroupByForm {...props} step={step} />;
    case 'unpivot':
      return <UnpivotForm {...props} step={step} />;
    case 'pivot':
      return <PivotForm {...props} step={step} />;
    case 'merge':
      return <MergeForm {...props} step={step} />;
    case 'append':
      return <AppendForm {...props} step={step} />;
    default:
      return null;
  }
}
