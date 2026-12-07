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
import { useEffect, useRef } from 'react';
import { t } from '@apache-superset/core/translation';
import { Select, Typography } from '@superset-ui/core/components';
import { chosenMetric, DynamicMetricProps } from './types';

/** Dynamic measure (md11): the measure the charts in scope show. */
export default function DynamicMetricPlugin(props: DynamicMetricProps) {
  const {
    formData,
    filterState,
    setDataMask,
    setFocusedFilter,
    unsetFocusedFilter,
    setHoveredFilter,
    unsetHoveredFilter,
    clearAllTrigger,
    onClearAllComplete,
  } = props;
  const choices = formData.metricChoices ?? [];
  const labels = formData.metricLabels ?? {};
  const value = chosenMetric(filterState);

  // The choice also goes in extraFormData: a change there is what makes the
  // dashboard re-run the charts in scope (as Dynamic group by does).
  const choose = (metric?: string) =>
    setDataMask({
      extraFormData: metric ? { custom_form_data: { mdp_metric: metric } } : {},
      filterState: metric
        ? { value: [metric], label: labels[metric] ?? metric }
        : { value: null },
    });

  // "Clear all": back to each chart's own measure.
  const latest = useRef({ choose, onClearAllComplete });
  useEffect(() => {
    latest.current = { choose, onClearAllComplete };
  });
  useEffect(() => {
    if (!clearAllTrigger) return;
    latest.current.choose(undefined);
    latest.current.onClearAllComplete?.(formData.nativeFilterId);
  }, [clearAllTrigger, formData.nativeFilterId]);

  if (!choices.length) {
    return (
      <Typography.Text type="secondary">
        {t('Choose the measures viewers may pick in the settings.')}
      </Typography.Text>
    );
  }
  return (
    <div
      onMouseEnter={setHoveredFilter}
      onMouseLeave={unsetHoveredFilter}
      onFocus={setFocusedFilter}
      onBlur={unsetFocusedFilter}
    >
      <Select
        ariaLabel={t('Measure')}
        allowClear
        placeholder={t('Each chart’s own measure')}
        value={value}
        onChange={next => choose((next as string) || undefined)}
        options={choices.map(name => ({
          value: name,
          label: labels[name] ?? name,
        }))}
        sortComparator={() => 0}
      />
    </div>
  );
}
