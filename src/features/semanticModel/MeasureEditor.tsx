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
import { getNumberFormatter } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Flex,
  Input,
  Modal,
  Radio,
  Select,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { previewMeasure } from './api';
import {
  Aggregation,
  FilterOperator,
  Measure,
  MeasurePreview,
  ModelColumn,
  ModelMetric,
  QuickKind,
  SemanticModel,
} from './types';

const Box = styled.div`
  ${({ theme }) => css`
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 2}px;
  `}
`;

const Row = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: ${theme.sizeUnit * 2}px;
    align-items: center;
    > * {
      flex: 1;
      min-width: 0;
    }
    > .fixed {
      flex: 0 0 auto;
    }
  `}
`;

const AGGREGATIONS: { value: Aggregation; label: string }[] = [
  { value: 'sum', label: t('Sum') },
  { value: 'avg', label: t('Average') },
  { value: 'min', label: t('Minimum') },
  { value: 'max', label: t('Maximum') },
  { value: 'count', label: t('Count of values') },
  { value: 'count_distinct', label: t('Distinct count') },
  { value: 'rows', label: t('Count of rows') },
];

const OPERATORS: { value: FilterOperator; label: string }[] = [
  { value: 'eq', label: t('equals') },
  { value: 'neq', label: t('does not equal') },
  { value: 'in', label: t('is one of') },
  { value: 'not_in', label: t('is not one of') },
  { value: 'gt', label: t('is greater than') },
  { value: 'gte', label: t('is at least') },
  { value: 'lt', label: t('is less than') },
  { value: 'lte', label: t('is at most') },
  { value: 'is_null', label: t('is empty') },
  { value: 'not_null', label: t('is not empty') },
];

const FORMATS = [
  { value: '', label: t('Automatic') },
  { value: ',.0f', label: t('Whole number (1,235)') },
  { value: ',.2f', label: t('Decimal (1,234.57)') },
  { value: '.1%', label: t('Percent (12.3%)') },
  { value: '.3s', label: t('Short (1.23k)') },
];

interface QuickOption {
  value: QuickKind;
  label: string;
  /** What the measure is named after its base, e.g. "Sales YoY %". */
  suffix: string;
  hint: string;
  format?: string;
}

export const QUICK: QuickOption[] = [
  {
    value: 'pct_change_prev_year',
    label: t('% change from previous year'),
    suffix: t('YoY %'),
    hint: t('Use in charts by Date › Year (or Year and Month).'),
    format: '.1%',
  },
  {
    value: 'change_prev_year',
    label: t('Change from previous year'),
    suffix: t('YoY change'),
    hint: t('Use in charts by Date › Year (or Year and Month).'),
  },
  {
    value: 'pct_change_prev_month',
    label: t('% change from previous month'),
    suffix: t('MoM %'),
    hint: t('Use in charts by Date › Year and Month.'),
    format: '.1%',
  },
  {
    value: 'change_prev_month',
    label: t('Change from previous month'),
    suffix: t('MoM change'),
    hint: t('Use in charts by Date › Year and Month.'),
  },
  {
    value: 'mtd',
    label: t('Month to date'),
    suffix: t('MTD'),
    hint: t('This month so far, as of today.'),
  },
  {
    value: 'qtd',
    label: t('Quarter to date'),
    suffix: t('QTD'),
    hint: t('This quarter so far, as of today.'),
  },
  {
    value: 'ytd',
    label: t('Year to date'),
    suffix: t('YTD'),
    hint: t('This calendar year so far, as of today.'),
  },
  {
    value: 'fytd',
    label: t('Fiscal year to date'),
    suffix: t('FYTD'),
    hint: t('This fiscal year so far, as of today.'),
  },
  {
    value: 'running_total',
    label: t('Running total'),
    suffix: t('running total'),
    hint: t('Adds up along the chosen field; use it on the chart’s axis.'),
  },
  {
    value: 'pct_of_total',
    label: t('% of total'),
    suffix: t('% of total'),
    hint: t('Each row’s share of the chart’s total.'),
    format: '.1%',
  },
  {
    value: 'rank',
    label: t('Rank'),
    suffix: t('rank'),
    hint: t('1 for the highest value in the chart.'),
    format: ',d',
  },
  {
    value: 'weighted_avg',
    label: t('Weighted average'),
    suffix: t('weighted average'),
    hint: t('Average of a field, weighted by another, e.g. price by quantity.'),
  },
];

const FUNCTIONS = [
  'SUM()',
  'AVERAGE()',
  'DISTINCTCOUNT()',
  'COUNTROWS()',
  'CALCULATE(, )',
  'DIVIDE(, )',
  'IF(, , )',
];

/** A preview value in the measure's own format, as charts will show it. */
export const formatValue = (format: string | null | undefined, value: number) =>
  format
    ? getNumberFormatter(format)(Number(value))
    : Number(value).toLocaleString(undefined, { maximumFractionDigits: 4 });

/** A measure's name from its label: "Net take %" → net_take. */
export const slug = (label: string): string => {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return /^[a-z]/.test(base) ? base : `m_${base || 'measure'}`;
};

export const newMeasure = (): Measure => ({
  name: '',
  label: '',
  kind: 'aggregate',
  aggregation: 'sum',
  column: null,
  filters: [],
  format: null,
});

const incomplete = (m: Measure): boolean => {
  if (!m.label.trim()) return true;
  if (m.kind === 'quick') {
    if (!m.quick) return true;
    if (m.quick === 'weighted_avg') return !m.column || !m.weight;
    return !m.base || (m.quick === 'running_total' && !m.along);
  }
  if (m.kind === 'aggregate') return m.aggregation !== 'rows' && !m.column;
  if (m.kind === 'ratio') return !m.numerator || !m.denominator;
  return !m.formula?.trim();
};

const fieldOptions = (fields: ModelColumn[]) =>
  fields
    .filter(f => !f.name.startsWith('date__is_'))
    .map(f => ({ value: f.name, label: f.label }));

const describe = (m: Measure): string => {
  if (m.kind === 'quick') {
    const label = QUICK.find(q => q.value === m.quick)?.label ?? '';
    return m.quick === 'weighted_avg'
      ? `${label}: ${m.column} × ${m.weight}`
      : `${label} ${t('of')} ${m.base}`;
  }
  if (m.kind === 'ratio') return `${m.numerator} ÷ ${m.denominator}`;
  if (m.kind === 'formula') return m.formula ?? '';
  const agg = AGGREGATIONS.find(a => a.value === m.aggregation)?.label;
  const filtered = m.filters.length ? t(', filtered') : '';
  return m.aggregation === 'rows'
    ? `${agg}${filtered}`
    : `${agg} ${t('of')} ${m.column}${filtered}`;
};

function QuickFields({
  measure,
  columns,
  references,
  onChange,
}: {
  measure: Measure;
  columns: { value: string; label: string }[];
  references: { value: string; label: string }[];
  onChange: (patch: Partial<Measure>) => void;
}) {
  const option = QUICK.find(q => q.value === measure.quick);
  // Name it after its parts while the name is still the suggested one.
  const suggest = (quick?: QuickKind | null, base?: string | null) => {
    const picked = QUICK.find(q => q.value === quick);
    const baseLabel = references.find(r => r.value === base)?.label;
    if (!picked) return {};
    const patch: Partial<Measure> = {};
    if (picked.format) patch.format = picked.format;
    if (picked.value === 'weighted_avg') return patch;
    if (baseLabel) patch.label = `${baseLabel} ${picked.suffix}`;
    return patch;
  };
  const named = QUICK.some(
    q =>
      measure.label === '' ||
      references.some(r => measure.label === `${r.label} ${q.suffix}`),
  );
  return (
    <Flex vertical gap="small">
      <Row>
        <Select
          ariaLabel={t('Calculation')}
          placeholder={t('Calculation')}
          options={QUICK.map(q => ({ value: q.value, label: q.label }))}
          value={measure.quick ?? undefined}
          onChange={value => {
            const quick = value as QuickKind;
            onChange({
              quick,
              ...(named ? suggest(quick, measure.base) : {}),
            });
          }}
          sortComparator={() => 0}
        />
        {measure.quick !== 'weighted_avg' && (
          <Select
            ariaLabel={t('Base measure')}
            placeholder={t('Base measure')}
            options={references}
            value={measure.base ?? undefined}
            showSearch
            onChange={value => {
              const base = String(value);
              onChange({
                base,
                ...(named ? suggest(measure.quick, base) : {}),
              });
            }}
          />
        )}
      </Row>
      {measure.quick === 'running_total' && (
        <Select
          ariaLabel={t('Runs along')}
          placeholder={t('Runs along (e.g. Date › Month)')}
          options={columns}
          value={measure.along ?? undefined}
          showSearch
          onChange={value => onChange({ along: String(value) })}
        />
      )}
      {measure.quick === 'weighted_avg' && (
        <Row>
          <Select
            ariaLabel={t('Value field')}
            placeholder={t('Value, e.g. price')}
            options={columns}
            value={measure.column ?? undefined}
            showSearch
            onChange={value => onChange({ column: String(value) })}
          />
          <Select
            ariaLabel={t('Weight field')}
            placeholder={t('Weight, e.g. quantity')}
            options={columns}
            value={measure.weight ?? undefined}
            showSearch
            onChange={value => onChange({ weight: String(value) })}
          />
        </Row>
      )}
      {option && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {option.hint}
        </Typography.Text>
      )}
    </Flex>
  );
}

interface MeasureFormProps {
  model: SemanticModel;
  fields: ModelColumn[];
  metrics: ModelMetric[];
  initial: Measure;
  isNew: boolean;
  onSave: (measure: Measure) => void;
  onHide: () => void;
}

function MeasureForm({
  model,
  fields,
  metrics,
  initial,
  isNew,
  onSave,
  onHide,
}: MeasureFormProps) {
  const [measure, setMeasure] = useState<Measure>(initial);
  const [groupBy, setGroupBy] = useState<string | null>(null);
  const [result, setResult] = useState<MeasurePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const columns = fieldOptions(fields);
  const references = metrics
    .filter(m => m.name !== initial.name)
    .map(m => ({ value: m.name, label: m.label }));
  const taken = new Set([
    ...fields.map(f => f.name),
    ...metrics.filter(m => m.name !== initial.name).map(m => m.name),
  ]);
  const nameTaken = taken.has(measure.name);

  const change = (patch: Partial<Measure>) => {
    setResult(null);
    setError(null);
    setMeasure(current => {
      const next = { ...current, ...patch };
      if (isNew && patch.label !== undefined) next.name = slug(patch.label);
      return next;
    });
  };
  const setFilter = (index: number, patch: Partial<Measure['filters'][0]>) =>
    change({
      filters: measure.filters.map((f, i) =>
        i === index ? { ...f, ...patch } : f,
      ),
    });
  const insert = (text: string) =>
    change({ formula: `${measure.formula ?? ''}${text}` });

  const test = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await previewMeasure(model, measure, groupBy));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      show
      onHide={onHide}
      title={isNew ? t('New measure') : t('Edit measure')}
      width="640px"
      primaryButtonName={t('Apply')}
      disablePrimaryButton={incomplete(measure) || nameTaken}
      onHandledPrimaryAction={() => onSave(measure)}
    >
      <Flex vertical gap="middle" data-test="measure-form">
        <Row>
          <Input
            aria-label={t('Measure name')}
            placeholder={t('Name, e.g. Net revenue')}
            value={measure.label}
            onChange={e => change({ label: e.target.value })}
          />
          <Select
            ariaLabel={t('Format')}
            options={FORMATS}
            value={measure.format ?? ''}
            onChange={value => change({ format: String(value) || null })}
            sortComparator={() => 0}
          />
        </Row>
        {nameTaken && (
          <Typography.Text type="danger">
            {t('A field or measure is already called %s.', measure.name)}
          </Typography.Text>
        )}
        <Radio.Group
          value={measure.kind}
          onChange={e => change({ kind: e.target.value })}
          options={[
            { value: 'aggregate', label: t('Aggregate a field') },
            { value: 'ratio', label: t('Ratio of two measures') },
            { value: 'formula', label: t('Formula') },
            { value: 'quick', label: t('Quick measure') },
          ]}
        />
        {measure.kind === 'aggregate' && (
          <>
            <Row>
              <Select
                ariaLabel={t('Aggregation')}
                options={AGGREGATIONS}
                value={measure.aggregation}
                onChange={value =>
                  change({ aggregation: value as Aggregation })
                }
                sortComparator={() => 0}
              />
              {measure.aggregation !== 'rows' && (
                <Select
                  ariaLabel={t('Field')}
                  placeholder={t('Field')}
                  options={columns}
                  value={measure.column ?? undefined}
                  showSearch
                  onChange={value => change({ column: String(value) })}
                />
              )}
            </Row>
            {measure.filters.map((flt, index) => (
              // Filters have no identity of their own and are never reordered.
              // eslint-disable-next-line react/no-array-index-key
              <Row key={index}>
                <Select
                  ariaLabel={t('Filter field')}
                  options={columns}
                  value={flt.column || undefined}
                  showSearch
                  onChange={value =>
                    setFilter(index, { column: String(value) })
                  }
                />
                <Select
                  ariaLabel={t('Filter operator')}
                  options={OPERATORS}
                  value={flt.operator}
                  onChange={value => {
                    const operator = value as FilterOperator;
                    const list = ['in', 'not_in'].includes(operator);
                    setFilter(index, {
                      operator,
                      values: list ? flt.values : flt.values.slice(0, 1),
                    });
                  }}
                  sortComparator={() => 0}
                />
                {['in', 'not_in'].includes(flt.operator) && (
                  <Select
                    ariaLabel={t('Filter values')}
                    placeholder={t('Type a value and press Enter')}
                    mode="multiple"
                    allowNewOptions
                    options={flt.values.map(v => ({
                      value: String(v),
                      label: String(v),
                    }))}
                    value={flt.values.map(String)}
                    onChange={value =>
                      setFilter(index, { values: value as string[] })
                    }
                  />
                )}
                {!['in', 'not_in', 'is_null', 'not_null'].includes(
                  flt.operator,
                ) && (
                  <Input
                    aria-label={t('Filter value')}
                    placeholder={t('Value')}
                    value={String(flt.values[0] ?? '')}
                    onChange={e =>
                      setFilter(index, {
                        values: e.target.value ? [e.target.value] : [],
                      })
                    }
                  />
                )}
                <Button
                  className="fixed"
                  buttonStyle="link"
                  aria-label={t('Remove filter')}
                  icon={<Icons.DeleteOutlined iconSize="m" />}
                  onClick={() =>
                    change({
                      filters: measure.filters.filter((_, i) => i !== index),
                    })
                  }
                />
              </Row>
            ))}
            <div>
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                icon={<Icons.PlusOutlined iconSize="s" />}
                onClick={() =>
                  change({
                    filters: [
                      ...measure.filters,
                      { column: '', operator: 'eq', values: [] },
                    ],
                  })
                }
              >
                {t('Only rows where…')}
              </Button>
            </div>
          </>
        )}
        {measure.kind === 'ratio' && (
          <Row>
            <Select
              ariaLabel={t('Numerator')}
              placeholder={t('Numerator')}
              options={references}
              value={measure.numerator ?? undefined}
              showSearch
              onChange={value => change({ numerator: String(value) })}
            />
            <span className="fixed">÷</span>
            <Select
              ariaLabel={t('Denominator')}
              placeholder={t('Denominator')}
              options={references}
              value={measure.denominator ?? undefined}
              showSearch
              onChange={value => change({ denominator: String(value) })}
            />
          </Row>
        )}
        {measure.kind === 'formula' && (
          <Flex vertical gap="small">
            <Input.TextArea
              aria-label={t('Formula text')}
              rows={4}
              placeholder="DIVIDE([Sales] - [Cost], [Sales])"
              value={measure.formula ?? ''}
              onChange={e => change({ formula: e.target.value })}
              style={{ fontFamily: 'monospace' }}
            />
            <Row>
              <Select
                ariaLabel={t('Insert measure')}
                placeholder={t('Insert measure')}
                options={references}
                value={null}
                showSearch
                onChange={value =>
                  insert(
                    `[${references.find(r => r.value === value)?.label ?? value}]`,
                  )
                }
              />
              <Select
                ariaLabel={t('Insert field')}
                placeholder={t('Insert field')}
                options={columns}
                value={null}
                showSearch
                onChange={value => insert(String(value))}
              />
              <Select
                ariaLabel={t('Insert function')}
                placeholder={t('Insert function')}
                options={FUNCTIONS.map(f => ({ value: f, label: f }))}
                value={null}
                onChange={value => insert(String(value))}
                sortComparator={() => 0}
              />
            </Row>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t(
                "[Measure] uses another measure. Fields go inside SUM, AVERAGE, MIN, MAX, COUNT or DISTINCTCOUNT, or as CALCULATE filters, e.g. CALCULATE([Sales], region = 'North').",
              )}
            </Typography.Text>
          </Flex>
        )}
        {measure.kind === 'quick' && (
          <QuickFields
            measure={measure}
            columns={columns}
            references={references}
            onChange={change}
          />
        )}
        <Input
          aria-label={t('Description')}
          placeholder={t('Description (optional)')}
          value={measure.description ?? ''}
          onChange={e => change({ description: e.target.value || null })}
        />
        <Box>
          <Flex vertical gap="small">
            <Row>
              <Select
                ariaLabel={t('Break down by')}
                placeholder={t('Break down by (optional)')}
                options={columns}
                value={groupBy ?? undefined}
                allowClear
                showSearch
                onChange={value => {
                  setGroupBy(value ? String(value) : null);
                  setResult(null);
                }}
              />
              <Button
                className="fixed"
                buttonStyle="secondary"
                buttonSize="small"
                loading={busy}
                disabled={incomplete(measure)}
                onClick={test}
              >
                {t('Preview')}
              </Button>
            </Row>
            {error && <Alert type="error" message={error} />}
            {result && (
              <div data-test="measure-preview">
                <Typography.Title level={4} style={{ margin: 0 }}>
                  {result.total === null
                    ? t('(empty)')
                    : formatValue(measure.format, result.total)}
                </Typography.Title>
                {result.rows.map(row => (
                  <Flex key={String(row.group)} justify="space-between">
                    <Typography.Text>
                      {String(row.group ?? '∅')}
                    </Typography.Text>
                    <Typography.Text>
                      {row.value === null
                        ? '—'
                        : formatValue(measure.format, row.value)}
                    </Typography.Text>
                  </Flex>
                ))}
                <Typography.Text code style={{ fontSize: 11 }}>
                  {result.sql}
                </Typography.Text>
              </div>
            )}
          </Flex>
        </Box>
      </Flex>
    </Modal>
  );
}

interface MeasureEditorProps {
  model: SemanticModel;
  fields: ModelColumn[];
  metrics: ModelMetric[];
  error?: string | null;
  onChange: (measures: Measure[]) => void;
}

/** Power BI's measures: reusable calculations saved with the model. */
export function MeasureEditor({
  model,
  fields,
  metrics,
  error,
  onChange,
}: MeasureEditorProps) {
  const measures = model.measures ?? [];
  const [editing, setEditing] = useState<number | 'new' | null>(null);

  const save = (measure: Measure) => {
    onChange(
      editing === 'new'
        ? [...measures, measure]
        : measures.map((m, i) => (i === editing ? measure : m)),
    );
    setEditing(null);
  };

  return (
    <Flex vertical gap="small" data-test="measure-editor">
      <Flex justify="space-between" align="center">
        <Typography.Text strong>
          {t('Measures (%s)', measures.length)}
        </Typography.Text>
        <Button
          buttonStyle="link"
          buttonSize="xsmall"
          icon={<Icons.PlusOutlined iconSize="s" />}
          onClick={() => setEditing('new')}
          disabled={!fields.length}
        >
          {t('New measure')}
        </Button>
      </Flex>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Saved with the model and offered as metrics in every chart, with time intelligence when the model has a calendar.',
        )}
      </Typography.Text>
      {error && <Alert type="warning" message={error} />}
      {measures.map((measure, index) => (
        <Box key={measure.name} data-test={`measure-${measure.name}`}>
          <Flex justify="space-between" align="center" gap="small">
            <button
              type="button"
              aria-label={t('Edit measure %s', measure.label)}
              onClick={() => setEditing(index)}
              css={theme => css`
                all: unset;
                cursor: pointer;
                flex: 1;
                min-width: 0;
                &:focus-visible {
                  outline: 2px solid ${theme.colorPrimary};
                }
              `}
            >
              <Flex vertical>
                <Flex gap="small" align="center">
                  <Typography.Text strong>{measure.label}</Typography.Text>
                  <Tag>{measure.kind}</Tag>
                </Flex>
                <Typography.Text
                  type="secondary"
                  ellipsis
                  style={{ fontSize: 12 }}
                >
                  {describe(measure)}
                </Typography.Text>
              </Flex>
            </button>
            <Button
              buttonStyle="link"
              buttonSize="xsmall"
              aria-label={t('Delete measure %s', measure.label)}
              icon={<Icons.DeleteOutlined iconSize="m" />}
              onClick={() => onChange(measures.filter((_, i) => i !== index))}
            />
          </Flex>
        </Box>
      ))}
      {editing !== null && (
        <MeasureForm
          model={model}
          fields={fields}
          metrics={metrics}
          initial={editing === 'new' ? newMeasure() : measures[editing]}
          isNew={editing === 'new'}
          onSave={save}
          onHide={() => setEditing(null)}
        />
      )}
    </Flex>
  );
}
