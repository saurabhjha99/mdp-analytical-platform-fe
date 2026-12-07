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
import {
  Flex,
  InputNumber,
  Slider,
  Typography,
} from '@superset-ui/core/components';
import { FilterPluginStyle } from '../common';
import {
  PluginFilterWhatIfProps,
  resolveWhatIf,
  WHATIF_NAME,
  whatIfMask,
} from './types';

/** What-if parameter (md11): a slider whose value measures use. */
export default function WhatIfFilterPlugin(props: PluginFilterWhatIfProps) {
  const {
    formData,
    height,
    width,
    filterState,
    setDataMask,
    setFocusedFilter,
    unsetFocusedFilter,
    setHoveredFilter,
    unsetHoveredFilter,
    clearAllTrigger,
    onClearAllComplete,
  } = props;
  const { name, min, max, step, defaultValue } = resolveWhatIf(formData);
  const current = Array.isArray(filterState.value)
    ? Number(filterState.value[0])
    : undefined;
  const value =
    current !== undefined && Number.isFinite(current) ? current : defaultValue;

  const latest = useRef({
    setDataMask,
    defaultValue,
    name,
    onClearAllComplete,
  });
  useEffect(() => {
    latest.current = { setDataMask, defaultValue, name, onClearAllComplete };
  });

  // The parameter always has a value: its default until someone moves it.
  useEffect(() => {
    if (current === undefined && WHATIF_NAME.test(name)) {
      setDataMask(whatIfMask(name, defaultValue));
    }
  }, [current, name, defaultValue, setDataMask]);

  // "Clear all" puts it back to its default.
  useEffect(() => {
    if (!clearAllTrigger) return;
    const {
      setDataMask: apply,
      defaultValue: initial,
      name: param,
    } = latest.current;
    if (WHATIF_NAME.test(param)) apply(whatIfMask(param, initial));
    latest.current.onClearAllComplete?.(formData.nativeFilterId);
  }, [clearAllTrigger, formData.nativeFilterId]);

  if (!WHATIF_NAME.test(name)) {
    return (
      <FilterPluginStyle height={height} width={width}>
        <Typography.Text type="secondary">
          {t('Name the parameter in its settings.')}
        </Typography.Text>
      </FilterPluginStyle>
    );
  }

  const choose = (next: number | null) => {
    if (next === null || !Number.isFinite(next)) return;
    setDataMask(whatIfMask(name, Math.min(Math.max(next, min), max)));
  };

  return (
    <FilterPluginStyle height={height} width={width}>
      <Flex
        gap="small"
        align="center"
        onMouseEnter={setHoveredFilter}
        onMouseLeave={unsetHoveredFilter}
        onFocus={setFocusedFilter}
        onBlur={unsetFocusedFilter}
      >
        <div style={{ flex: 1, minWidth: 80 }}>
          <Slider
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={next => choose(next as number)}
            aria-label={t('Parameter value')}
          />
        </div>
        <InputNumber
          aria-label={t('Value')}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={next => choose(next as number | null)}
          style={{ width: 90 }}
        />
      </Flex>
    </FilterPluginStyle>
  );
}
