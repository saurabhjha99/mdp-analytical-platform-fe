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
import { useDispatch, useSelector } from 'react-redux';
import { DataMask } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';
import { useTheme } from '@apache-superset/core/theme';
import { Button, Flex, Typography } from '@superset-ui/core/components';
import { updateDataMask } from 'src/dataMask/actions';
import { getSelectExtraFormData } from 'src/filters/utils';
import { AgentFilter } from 'src/features/agentLog/ask';

interface FiltersState {
  nativeFilters?: { filters?: Record<string, unknown> };
}

/** The data mask a filter's own control would set for this value. */
export const dataMaskFor = (filter: AgentFilter): DataMask => {
  if (filter.kind === 'time') {
    const value = typeof filter.value === 'string' ? filter.value : undefined;
    return {
      extraFormData: value ? { time_range: value } : {},
      filterState: { value },
    };
  }
  const values = Array.isArray(filter.value) ? filter.value : [];
  return {
    extraFormData: getSelectExtraFormData(filter.column ?? '', values),
    filterState: {
      value: values.length ? values : null,
      label: values.join(', '),
    },
  };
};

const describe = (filter: AgentFilter): string => {
  if (Array.isArray(filter.value)) {
    return filter.value.length ? filter.value.join(', ') : t('cleared');
  }
  return filter.value || t('cleared');
};

/**
 * The agent's proposed filter values and an "Apply to dashboard" button
 * (ag18). Nothing changes until the person presses it; filters no longer on
 * the dashboard are skipped.
 */
export default function ApplyFiltersButton({
  filters,
}: {
  filters: AgentFilter[];
}) {
  const theme = useTheme();
  const dispatch = useDispatch();
  const known = useSelector(
    (state: FiltersState) => state.nativeFilters?.filters ?? {},
  );
  const [applied, setApplied] = useState(false);
  const usable = filters.filter(f => f.filter_id in known);
  if (!usable.length) return null;

  const apply = () => {
    usable.forEach(f => dispatch(updateDataMask(f.filter_id, dataMaskFor(f))));
    setApplied(true);
  };

  return (
    <Flex
      vertical
      gap={theme.sizeUnit}
      data-test="agent-apply-filters"
      style={{
        padding: theme.sizeUnit * 2,
        border: `1px solid ${theme.colorBorderSecondary}`,
        borderRadius: theme.borderRadius,
      }}
    >
      {usable.map(f => (
        <Typography.Text key={f.filter_id}>
          <Typography.Text strong>{f.filter}</Typography.Text>: {describe(f)}
        </Typography.Text>
      ))}
      <Flex justify="flex-start">
        <Button buttonStyle="primary" onClick={apply} disabled={applied}>
          {applied ? t('Applied to dashboard') : t('Apply to dashboard')}
        </Button>
      </Flex>
    </Flex>
  );
}
