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
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Flex,
  Input,
  Loading,
  Modal,
  Select,
  Table,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { Icons } from '@superset-ui/core/components/Icons';
import { loadModelMeasures, previewCalculatedTable, TablePreview } from './api';
import {
  CalculatedTable,
  CalculatedTableKind,
  Condition,
  ConditionOp,
  ModelColumn,
  ModelMeasure,
  Scalar,
  SemanticModel,
} from './types';

const Box = styled.div`
  ${({ theme }) => css`
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 2}px;
  `}
`;

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const KINDS: { value: CalculatedTableKind; label: string }[] = [
  { value: 'summarize', label: t('Summary (fields and measures)') },
  { value: 'distinct', label: t('Distinct values') },
  { value: 'top_n', label: t('Top N by a measure') },
  { value: 'filter', label: t('Rows that meet conditions') },
];

const OPS: ConditionOp[] = [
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

let counter = 0;
const newId = () => {
  counter += 1;
  return `ct${Date.now().toString(36)}${counter}`;
};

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

const valueText = (value: Condition['value']) =>
  Array.isArray(value) ? value.join(', ') : value == null ? '' : String(value);

/** What's missing before a table can be saved, if anything. */
export function tableProblem(table: CalculatedTable): string | null {
  if (!NAME.test(table.name))
    return t('Name: letters, digits and _ only, not starting with a digit');
  if (table.kind !== 'filter' && !table.fields.length)
    return t('Choose at least one field');
  if (table.kind === 'top_n' && (!table.measures.length || !table.limit))
    return t('Choose a measure and N');
  return null;
}

interface Props {
  model: SemanticModel;
  fields: ModelColumn[];
  /** The saved model's dataset, once saved. */
  datasetId: number | null;
  onChange: (tables: CalculatedTable[]) => void;
}

/** Power BI's calculated tables, built without DAX. */
export function CalculatedTablesEditor({
  model,
  fields,
  datasetId,
  onChange,
}: Props) {
  const tables = model.calculated_tables ?? [];
  const [measures, setMeasures] = useState<ModelMeasure[]>([]);
  const [preview, setPreview] = useState<{
    name: string;
    result?: TablePreview;
    error?: string;
  } | null>(null);

  useEffect(() => {
    if (!datasetId) return;
    loadModelMeasures(datasetId)
      .then(setMeasures)
      .catch(() => setMeasures([]));
  }, [datasetId]);

  const fieldOptions = fields
    .filter(f => !f.name.startsWith('date__is_'))
    .map(f => ({ value: f.name, label: f.label }));
  const measureOptions = measures.map(m => ({ value: m.name, label: m.label }));
  const replace = (index: number, next: CalculatedTable) =>
    onChange(tables.map((table, i) => (i === index ? next : table)));

  const runPreview = (table: CalculatedTable) => {
    if (!datasetId) return;
    setPreview({ name: table.name });
    previewCalculatedTable(datasetId, table)
      .then(result => setPreview({ name: table.name, result }))
      .catch(e =>
        setPreview({ name: table.name, error: (e as Error).message }),
      );
  };

  return (
    <Flex vertical gap="small" data-test="calculated-tables-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>{t('Calculated tables')}</Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.PlusOutlined iconSize="s" />}
          disabled={!fields.length || tables.length >= 20}
          onClick={() =>
            onChange([
              ...tables,
              {
                id: newId(),
                name: `table_${tables.length + 1}`,
                kind: 'summarize',
                fields: [],
                measures: [],
                filters: [],
              },
            ])
          }
        >
          {t('New table')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Tables computed from the model, saved as datasets when you save the model. They keep the model’s personal-data and field security.',
        )}
      </Typography.Text>
      {!datasetId && tables.length > 0 && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t('Save the model to choose its measures and preview tables.')}
        </Typography.Text>
      )}
      {tables.map((table, index) => {
        const problem = tableProblem(table);
        const usesMeasures =
          table.kind === 'summarize' || table.kind === 'top_n';
        return (
          <Box key={table.id} data-test={`calculated-table-${index}`}>
            <Flex vertical gap={6}>
              <Flex gap="small" align="center">
                <Input
                  aria-label={t('Table name')}
                  value={table.name}
                  status={NAME.test(table.name) ? undefined : 'error'}
                  onChange={event =>
                    replace(index, { ...table, name: event.target.value })
                  }
                />
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  aria-label={t('Delete table %s', table.name)}
                  icon={<Icons.DeleteOutlined iconSize="m" />}
                  onClick={() => onChange(tables.filter((_, i) => i !== index))}
                />
              </Flex>
              <Select
                ariaLabel={t('Kind of %s', table.name)}
                value={table.kind}
                options={KINDS}
                onChange={value => {
                  const kind = value as CalculatedTableKind;
                  replace(index, {
                    ...table,
                    kind,
                    measures:
                      kind === 'summarize' || kind === 'top_n'
                        ? table.measures
                        : [],
                    limit: kind === 'top_n' ? (table.limit ?? 10) : null,
                    order_by: kind === 'top_n' ? table.order_by : null,
                  });
                }}
              />
              <Select
                ariaLabel={t('Fields of %s', table.name)}
                mode="multiple"
                value={table.fields}
                options={fieldOptions}
                placeholder={
                  table.kind === 'filter' ? t('All fields') : t('Choose fields')
                }
                onChange={value =>
                  replace(index, { ...table, fields: value as string[] })
                }
              />
              {usesMeasures && (
                <Select
                  ariaLabel={t('Measures of %s', table.name)}
                  mode="multiple"
                  value={table.measures}
                  options={measureOptions}
                  disabled={!datasetId}
                  placeholder={t('Choose measures')}
                  onChange={value =>
                    replace(index, {
                      ...table,
                      measures: value as string[],
                      order_by: (value as string[]).includes(
                        table.order_by ?? '',
                      )
                        ? table.order_by
                        : ((value as string[])[0] ?? null),
                    })
                  }
                />
              )}
              {table.kind === 'top_n' && (
                <Flex gap="small" align="center">
                  <Typography.Text type="secondary">{t('Top')}</Typography.Text>
                  <Input
                    type="number"
                    min={1}
                    aria-label={t('N for %s', table.name)}
                    value={table.limit ?? ''}
                    style={{ width: 90 }}
                    onChange={event =>
                      replace(index, {
                        ...table,
                        limit: Number(event.target.value) || null,
                      })
                    }
                  />
                  <Typography.Text type="secondary">{t('by')}</Typography.Text>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Select
                      ariaLabel={t('Rank %s by', table.name)}
                      value={table.order_by ?? undefined}
                      options={measureOptions.filter(o =>
                        table.measures.includes(o.value),
                      )}
                      onChange={value =>
                        replace(index, { ...table, order_by: String(value) })
                      }
                    />
                  </div>
                </Flex>
              )}
              {table.filters.map((condition, position) => (
                <Flex key={position} gap={4} align="center">
                  <div style={{ flex: 2, minWidth: 0 }}>
                    <Select
                      ariaLabel={t('Condition %s field', position + 1)}
                      value={condition.field}
                      options={fieldOptions}
                      showSearch
                      onChange={value =>
                        replace(index, {
                          ...table,
                          filters: table.filters.map((c, i) =>
                            i === position ? { ...c, field: String(value) } : c,
                          ),
                        })
                      }
                    />
                  </div>
                  <div style={{ width: 110 }}>
                    <Select
                      ariaLabel={t('Condition %s operator', position + 1)}
                      value={condition.op}
                      options={OPS.map(op => ({ value: op, label: op }))}
                      onChange={value => {
                        const op = value as ConditionOp;
                        replace(index, {
                          ...table,
                          filters: table.filters.map((c, i) =>
                            i === position
                              ? {
                                  ...c,
                                  op,
                                  value: conditionValue(op, valueText(c.value)),
                                }
                              : c,
                          ),
                        });
                      }}
                    />
                  </div>
                  {condition.op !== 'IS NULL' &&
                    condition.op !== 'IS NOT NULL' && (
                      <Input
                        aria-label={t('Condition %s value', position + 1)}
                        style={{ flex: 2 }}
                        placeholder={
                          condition.op === 'IN' || condition.op === 'NOT IN'
                            ? t('a, b, c')
                            : t('Value')
                        }
                        value={valueText(condition.value)}
                        onChange={event =>
                          replace(index, {
                            ...table,
                            filters: table.filters.map((c, i) =>
                              i === position
                                ? {
                                    ...c,
                                    value: conditionValue(
                                      c.op,
                                      event.target.value,
                                    ),
                                  }
                                : c,
                            ),
                          })
                        }
                      />
                    )}
                  <Button
                    buttonStyle="link"
                    buttonSize="xsmall"
                    aria-label={t('Remove condition %s', position + 1)}
                    icon={<Icons.CloseOutlined iconSize="s" />}
                    onClick={() =>
                      replace(index, {
                        ...table,
                        filters: table.filters.filter((_, i) => i !== position),
                      })
                    }
                  />
                </Flex>
              ))}
              <Flex gap="small" align="center" wrap="wrap">
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  icon={<Icons.PlusOutlined iconSize="s" />}
                  disabled={!fieldOptions.length || table.filters.length >= 20}
                  onClick={() =>
                    replace(index, {
                      ...table,
                      filters: [
                        ...table.filters,
                        { field: fieldOptions[0].value, op: '==', value: '' },
                      ],
                    })
                  }
                >
                  {t('Add condition')}
                </Button>
                <Button
                  buttonStyle="secondary"
                  buttonSize="xsmall"
                  disabled={!datasetId || Boolean(problem)}
                  tooltip={problem ?? undefined}
                  onClick={() => runPreview(table)}
                >
                  {t('Preview')}
                </Button>
                {table.dataset_id && (
                  <Typography.Link
                    href={`/explore/?datasource_type=table&datasource_id=${table.dataset_id}`}
                    target="_blank"
                  >
                    {t('Open dataset')}
                  </Typography.Link>
                )}
              </Flex>
              {problem && (
                <Typography.Text type="warning" style={{ fontSize: 12 }}>
                  {problem}
                </Typography.Text>
              )}
            </Flex>
          </Box>
        );
      })}
      {preview && (
        <Modal
          show
          onHide={() => setPreview(null)}
          name="calculated-table-preview"
          title={t('Preview: %s', preview.name)}
          width={900}
          footer={
            <Button onClick={() => setPreview(null)}>{t('Close')}</Button>
          }
        >
          {preview.error && <Alert type="error" message={preview.error} />}
          {!preview.error && !preview.result && (
            <Loading position="inline-centered" />
          )}
          {preview.result && (
            <Flex vertical gap="small">
              <Typography.Text type="secondary">
                {t(
                  'First %s rows, from the saved model, as you may see them.',
                  preview.result.data.length,
                )}
              </Typography.Text>
              <Table
                data={preview.result.data.map((row, i) => ({
                  ...row,
                  __key: i,
                }))}
                rowKey="__key"
                columns={preview.result.columns.map(name => ({
                  title: name,
                  dataIndex: name,
                  key: name,
                  render: (value: unknown) =>
                    value === null || value === undefined ? '' : String(value),
                }))}
                size={TableSize.Small}
                usePagination={false}
                scroll={{ x: 'max-content', y: 400 }}
              />
            </Flex>
          )}
        </Modal>
      )}
    </Flex>
  );
}
