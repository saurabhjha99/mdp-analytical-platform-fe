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
import { useEffect, useMemo, useRef } from 'react';
import { t, tn } from '@apache-superset/core/translation';
import { ensureIsArray, getColumnLabel } from '@superset-ui/core';
import {
  Button,
  Flex,
  InputNumber,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { FilterPluginStyle } from '../common';
import {
  clampN,
  PluginFilterTopNProps,
  TOPN_DEFAULTS,
  TopNDirection,
  TopNOwnState,
} from './types';

const DIRECTIONS: { value: TopNDirection; label: string }[] = [
  { value: 'top', label: t('Top') },
  { value: 'bottom', label: t('Bottom') },
];

/** Top N filter (va07): keeps the column's N highest or lowest values. */
export default function TopNFilterPlugin(props: PluginFilterTopNProps) {
  const {
    data,
    formData,
    height,
    width,
    filterState,
    ownState = {},
    setDataMask,
    setFocusedFilter,
    unsetFocusedFilter,
    setHoveredFilter,
    unsetHoveredFilter,
    clearAllTrigger,
    onClearAllComplete,
  } = props;
  const column = getColumnLabel(ensureIsArray(formData.groupby)[0] ?? '');
  const metric = formData.rankMetric;
  const own = ownState as TopNOwnState;
  const n = clampN(own.n ?? formData.topN, TOPN_DEFAULTS.topN);
  const direction =
    own.direction ?? formData.topDirection ?? TOPN_DEFAULTS.topDirection;
  const off = Boolean(own.off);

  const values = useMemo(
    () => data.map(row => row[column]).filter(v => v !== undefined),
    [data, column],
  );
  const label = t(
    '%s %s by %s',
    direction === 'top' ? t('Top') : t('Bottom'),
    n,
    metric ?? '',
  );

  // The latest values, so the effects below run only when they should.
  const latest = useRef({
    setDataMask,
    label,
    current: filterState.value,
    n,
    direction,
    onClearAllComplete,
    filterId: formData.nativeFilterId,
  });
  useEffect(() => {
    latest.current = {
      setDataMask,
      label,
      current: filterState.value,
      n,
      direction,
      onClearAllComplete,
      filterId: formData.nativeFilterId,
    };
  });

  // Apply the ranked values once they arrive, and again whenever they change.
  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (off || !metric || !column || !data.length) return;
    const key = JSON.stringify([values, n, direction]);
    const { current, setDataMask: apply, label: name } = latest.current;
    if (
      applied.current === key &&
      JSON.stringify(current) === JSON.stringify(values)
    )
      return;
    applied.current = key;
    apply({
      extraFormData: { filters: [{ col: column, op: 'IN', val: values }] },
      filterState: { value: values, label: name },
      ownState: { n, direction },
    });
  }, [values, n, direction, off, metric, column, data.length]);

  // "Clear all" switches the filter off until it is turned on again.
  useEffect(() => {
    if (!clearAllTrigger) return;
    const {
      setDataMask: apply,
      n: count,
      direction: way,
      onClearAllComplete: done,
      filterId,
    } = latest.current;
    applied.current = null;
    apply({
      extraFormData: {},
      filterState: { value: null },
      ownState: { n: count, direction: way, off: true },
    });
    done?.(filterId);
  }, [clearAllTrigger]);

  const choose = (next: Partial<TopNOwnState>) => {
    applied.current = null;
    setDataMask({
      extraFormData: {},
      filterState: { value: null },
      ownState: { n, direction, ...next, off: false },
    });
  };

  if (!metric || !column) {
    return (
      <FilterPluginStyle height={height} width={width}>
        <Typography.Text type="secondary">
          {t('Choose the metric to rank by in the filter’s settings.')}
        </Typography.Text>
      </FilterPluginStyle>
    );
  }

  return (
    <FilterPluginStyle height={height} width={width}>
      <Flex
        vertical
        gap={4}
        onMouseEnter={setHoveredFilter}
        onMouseLeave={unsetHoveredFilter}
        onFocus={setFocusedFilter}
        onBlur={unsetFocusedFilter}
      >
        <Flex gap="small" align="center">
          <div style={{ width: 110 }}>
            <Select
              ariaLabel={t('Top or bottom')}
              value={direction}
              options={DIRECTIONS}
              onChange={value => choose({ direction: value as TopNDirection })}
              sortComparator={() => 0}
            />
          </div>
          <InputNumber
            aria-label={t('How many')}
            min={1}
            max={1000}
            value={n}
            onChange={value => choose({ n: clampN(value, n) })}
            style={{ width: 80 }}
          />
          <Typography.Text type="secondary" ellipsis>
            {t('by %s', metric)}
          </Typography.Text>
        </Flex>
        {off ? (
          <Flex gap="small" align="center">
            <Typography.Text type="secondary">{t('Off')}</Typography.Text>
            <Button buttonSize="xsmall" onClick={() => choose({})}>
              {t('Turn on')}
            </Button>
          </Flex>
        ) : (
          <Typography.Text
            type="secondary"
            ellipsis={{ tooltip: values.join(', ') }}
            data-test="topn-values"
          >
            {values.length
              ? tn(
                  '%s value: %s',
                  '%s values: %s',
                  values.length,
                  values.length,
                  values.join(', '),
                )
              : t('Loading…')}
          </Typography.Text>
        )}
      </Flex>
    </FilterPluginStyle>
  );
}
