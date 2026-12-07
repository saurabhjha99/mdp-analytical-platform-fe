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
 * MDP filter settings (va07): Top N's ranking, and how a filter behaves for
 * viewers (locked, hidden, shown only on its tabs).
 */
import { t } from '@apache-superset/core/translation';
import { Metric } from '@superset-ui/core';
import {
  Checkbox,
  Flex,
  Form,
  FormItem,
  Input,
  type FormInstance,
  InputNumber,
  Radio,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { MAX_TOP_N, TOPN_DEFAULTS } from 'src/filters/components/TopN/types';
import {
  WHATIF_DEFAULTS,
  WHATIF_NAME,
} from 'src/filters/components/WhatIf/types';
import { VIEWER_SETTINGS } from '../../viewerSettings';


export function TopNSettings({
  filterId,
  metrics,
  initial,
  onChange,
}: {
  filterId: string;
  metrics: Metric[];
  initial?: Record<string, unknown>;
  onChange: () => void;
}) {
  const path = (key: string) => ['filters', filterId, 'controlValues', key];
  return (
    <Flex vertical gap="small" data-test="topn-settings">
      <FormItem
        name={path('rankMetric')}
        initialValue={initial?.rankMetric}
        label={t('Rank by')}
        rules={[{ required: true, message: t('Choose a metric to rank by') }]}
      >
        <Select
          ariaLabel={t('Rank by')}
          options={metrics.map(metric => ({
            value: metric.metric_name,
            label: metric.verbose_name || metric.metric_name,
          }))}
          onChange={onChange}
        />
      </FormItem>
      <Flex gap="middle">
        <FormItem
          name={path('topDirection')}
          initialValue={initial?.topDirection ?? TOPN_DEFAULTS.topDirection}
          label={t('Keep')}
        >
          <Radio.GroupWrapper
            options={[
              { value: 'top', label: t('Top') },
              { value: 'bottom', label: t('Bottom') },
            ]}
            onChange={onChange}
          />
        </FormItem>
        <FormItem
          name={path('topN')}
          initialValue={initial?.topN ?? TOPN_DEFAULTS.topN}
          label={t('How many')}
        >
          <InputNumber
            aria-label={t('How many')}
            min={1}
            max={MAX_TOP_N}
            onChange={onChange}
          />
        </FormItem>
      </Flex>
      <Typography.Text type="secondary">
        {t(
          'Viewers can change these in the filter bar unless the filter is locked.',
        )}
      </Typography.Text>
    </Flex>
  );
}

export function ViewerSettings({
  filterId,
  initial,
  onChange,
}: {
  filterId: string;
  initial?: Record<string, unknown>;
  onChange: () => void;
}) {
  const item = (key: string, label: string, help: string) => (
    <FormItem
      name={['filters', filterId, 'controlValues', key]}
      initialValue={Boolean(initial?.[key])}
      valuePropName="checked"
      style={{ marginBottom: 4 }}
      help={help}
    >
      <Checkbox onChange={onChange}>{label}</Checkbox>
    </FormItem>
  );
  return (
    <Flex vertical gap={4} data-test="viewer-settings">
      <Typography.Text strong>{t('For viewers')}</Typography.Text>
      {item(
        VIEWER_SETTINGS.locked,
        t('Lock'),
        t('Viewers see the value but can’t change it.'),
      )}
      {item(
        VIEWER_SETTINGS.hidden,
        t('Hide'),
        t(
          'Still applied, but not shown to viewers. Give the filter a default value.',
        ),
      )}
      {item(
        VIEWER_SETTINGS.onlyOnTabs,
        t('Show only on its tabs'),
        t('Hidden, rather than listed as out of scope, on other tabs.'),
      )}
      <Typography.Text type="secondary">
        {t(
          'Locking and hiding shape the filter bar; they don’t restrict data. Use row-level security for that.',
        )}
      </Typography.Text>
    </Flex>
  );
}

/** A what-if parameter's name, range, step and default (md11). */
export function WhatIfParameterSettings({
  filterId,
  initial,
  onChange,
  form,
}: {
  filterId: string;
  initial?: Record<string, unknown>;
  onChange: () => void;
  form: FormInstance;
}) {
  const path = (key: string) => ['filters', filterId, 'controlValues', key];
  const name = Form.useWatch(path('paramName'), form) as string | undefined;
  const fallback = Form.useWatch(path('paramDefault'), form) as
    | number
    | undefined;
  const number = (key: keyof typeof WHATIF_DEFAULTS, label: string) => (
    <FormItem
      name={path(key)}
      initialValue={initial?.[key] ?? WHATIF_DEFAULTS[key]}
      label={label}
      rules={[{ required: true, message: t('Enter a number') }]}
    >
      <InputNumber aria-label={label} onChange={onChange} />
    </FormItem>
  );
  return (
    <Flex vertical gap="small" data-test="whatif-settings">
      <FormItem
        name={path('paramName')}
        initialValue={initial?.paramName}
        label={t('Parameter name')}
        rules={[
          { required: true, message: t('Name the parameter') },
          {
            pattern: WHATIF_NAME,
            message: t(
              'Use letters, digits and underscores, starting with a letter',
            ),
          },
        ]}
      >
        <Input
          aria-label={t('Parameter name')}
          placeholder="price_change"
          onChange={onChange}
        />
      </FormItem>
      <Flex gap="middle" wrap>
        {number('paramMin', t('Minimum'))}
        {number('paramMax', t('Maximum'))}
        {number('paramStep', t('Step'))}
        {number('paramDefault', t('Default'))}
      </Flex>
      <Typography.Text type="secondary">
        {t('Use it in a measure or calculated column as')}{' '}
        <Typography.Text code copyable>
          {`WHATIF('${name && WHATIF_NAME.test(name) ? name : 'name'}', ${
            fallback ?? WHATIF_DEFAULTS.paramDefault
          })`}
        </Typography.Text>
      </Typography.Text>
    </Flex>
  );
}

/** Which measures viewers may pick in a Dynamic measure control (md11). */
export function DynamicMetricChoices({
  filterId,
  metrics,
  initial,
  onChange,
  form,
}: {
  filterId: string;
  metrics: Metric[];
  initial?: Record<string, unknown>;
  onChange: () => void;
  form: FormInstance;
}) {
  const path = (key: string) => ['filters', filterId, 'controlValues', key];
  const labelOf = (name: string) => {
    const metric = metrics.find(m => m.metric_name === name);
    return metric?.verbose_name || name;
  };
  return (
    <Flex vertical gap="small" data-test="dynamic-metric-settings">
      <FormItem
        name={path('metricChoices')}
        initialValue={initial?.metricChoices ?? []}
        label={t('Measures viewers can choose')}
        rules={[{ required: true, message: t('Choose at least one measure') }]}
      >
        <Select
          ariaLabel={t('Measures viewers can choose')}
          mode="multiple"
          options={metrics.map(metric => ({
            value: metric.metric_name,
            label: metric.verbose_name || metric.metric_name,
          }))}
          onChange={value => {
            const names = (value as string[]) ?? [];
            form.setFieldValue(
              path('metricLabels'),
              Object.fromEntries(names.map(name => [name, labelOf(name)])),
            );
            onChange();
          }}
        />
      </FormItem>
      <FormItem
        name={path('metricLabels')}
        initialValue={initial?.metricLabels ?? {}}
        hidden
      />
      <Typography.Text type="secondary">
        {t(
          "The choice replaces the first measure of the charts in scope that use this dataset. With nothing chosen, each chart shows its own.",
        )}
      </Typography.Text>
    </Flex>
  );
}
