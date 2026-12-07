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
  FormItem,
  InputNumber,
  Radio,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { MAX_TOP_N, TOPN_DEFAULTS } from 'src/filters/components/TopN/types';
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
