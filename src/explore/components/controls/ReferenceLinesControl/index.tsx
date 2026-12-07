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
import { t } from '@apache-superset/core/translation';
import {
  Button,
  Flex,
  Input,
  InputNumber,
  Select,
  Typography,
} from '@superset-ui/core/components';
import RuleListControl, {
  ColumnChoice,
  RuleFormProps,
} from '../CellRulesControl/RuleListControl';

export type ReferenceKind =
  | 'average'
  | 'median'
  | 'percentile'
  | 'min'
  | 'max'
  | 'constant';

export interface ReferenceLine {
  kind: ReferenceKind;
  series?: string;
  percentile?: number;
  value?: number;
  label?: string;
}

const KINDS: { value: ReferenceKind; label: string }[] = [
  { value: 'average', label: t('Average') },
  { value: 'median', label: t('Median') },
  { value: 'percentile', label: t('Percentile') },
  { value: 'min', label: t('Minimum') },
  { value: 'max', label: t('Maximum') },
  { value: 'constant', label: t('Constant') },
];

const EVERY = '';

export function describeLine(line: ReferenceLine): string {
  const kind =
    line.kind === 'percentile'
      ? t('%sth percentile', line.percentile ?? 90)
      : line.kind === 'constant'
        ? t('Constant %s', line.value ?? '')
        : (KINDS.find(k => k.value === line.kind)?.label ?? line.kind);
  const name = line.label ? `${line.label} (${kind})` : kind;
  return line.series ? `${name} · ${line.series}` : name;
}

function LineForm({ rule, columns, onSave }: RuleFormProps<ReferenceLine>) {
  const [kind, setKind] = useState<ReferenceKind>(rule?.kind ?? 'average');
  const [series, setSeries] = useState(rule?.series ?? EVERY);
  const [share, setShare] = useState<number | undefined>(
    rule?.percentile ?? 90,
  );
  const [value, setValue] = useState<number | undefined>(rule?.value);
  const [label, setLabel] = useState(rule?.label ?? '');
  const ready =
    (kind !== 'percentile' ||
      (share !== undefined && share >= 0 && share <= 100)) &&
    (kind !== 'constant' || value !== undefined);

  return (
    <Flex vertical gap="small">
      <Typography.Text strong>{t('Line')}</Typography.Text>
      <Select
        ariaLabel={t('Line')}
        options={KINDS}
        value={kind}
        onChange={next => setKind(next as ReferenceKind)}
        sortComparator={() => 0}
      />
      {kind === 'percentile' && (
        <InputNumber
          aria-label={t('Percentile')}
          min={0}
          max={100}
          value={share}
          onChange={next => setShare((next as number) ?? undefined)}
          addonAfter="%"
        />
      )}
      {kind === 'constant' && (
        <InputNumber
          aria-label={t('Value')}
          placeholder={t('Value')}
          value={value}
          onChange={next => setValue((next as number) ?? undefined)}
          style={{ width: '100%' }}
        />
      )}
      <Typography.Text strong>{t('For')}</Typography.Text>
      <Select
        ariaLabel={t('Series')}
        value={series}
        onChange={next => setSeries((next as string) ?? EVERY)}
        options={[
          { value: EVERY, label: t('Every series') },
          ...columns.map(c => ({ value: c.value, label: c.label })),
        ]}
        sortComparator={() => 0}
      />
      <Typography.Text strong>{t('Label')}</Typography.Text>
      <Input
        aria-label={t('Label')}
        placeholder={t('Optional, e.g. Target')}
        value={label}
        onChange={e => setLabel(e.target.value)}
      />
      <Flex justify="flex-end">
        <Button
          buttonStyle="primary"
          disabled={!ready}
          onClick={() =>
            onSave([
              {
                kind,
                ...(series ? { series } : {}),
                ...(kind === 'percentile' ? { percentile: share } : {}),
                ...(kind === 'constant' ? { value } : {}),
                ...(label.trim() ? { label: label.trim() } : {}),
              },
            ])
          }
        >
          {t('Apply')}
        </Button>
      </Flex>
    </Flex>
  );
}

/** Reference lines of the analytics pane (va06). */
export default function ReferenceLinesControl(
  props: { seriesChoices?: ColumnChoice[] } & Record<string, unknown>,
) {
  return (
    <RuleListControl<ReferenceLine>
      {...props}
      columns={props.seriesChoices ?? []}
      describe={describeLine}
      addLabel={t('Add reference line')}
      Form={LineForm}
    />
  );
}
