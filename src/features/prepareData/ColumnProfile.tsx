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
import { Fragment } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Descriptions,
  Flex,
  Loading,
  Tooltip,
  Typography,
} from '@superset-ui/core/components';
import type { Scalar } from 'src/features/columnBuilder/types';
import type { ColumnProfile, ColumnStats } from './types';

/** "12.5%" of total; "0%" when there are no rows. */
export function percent(part: number, total: number): string {
  if (!total) return '0%';
  const value = (part / total) * 100;
  if (value > 0 && value < 1) return '<1%';
  if (value < 100 && value > 99) return '>99%';
  return `${Math.round(value)}%`;
}

/** A value as the profile shows it: nulls marked, numbers rounded. */
export function formatValue(value: Scalar | undefined, digits = 4): string {
  if (value === null || value === undefined) return t('(null)');
  if (typeof value === 'number') {
    return value.toLocaleString(undefined, { maximumFractionDigits: digits });
  }
  if (value === '') return t('(blank)');
  return String(value);
}

const Bar = styled.div`
  ${({ theme }) => css`
    display: flex;
    height: ${theme.sizeUnit}px;
    border-radius: ${theme.sizeUnit}px;
    overflow: hidden;
    background: ${theme.colorFillSecondary};
    min-width: ${theme.sizeUnit * 20}px;
  `}
`;

const Segment = styled.div<{ tone: 'valid' | 'empty' | 'null' }>`
  ${({ theme, tone }) => css`
    background: ${
      tone === 'valid'
        ? theme.colorSuccess
        : tone === 'empty'
          ? theme.colorWarning
          : theme.colorTextQuaternary
    };
  `}
`;

/** Power Query's column quality: valid, empty and null shares as one bar. */
export function ColumnQuality({ stats }: { stats: ColumnStats }) {
  const parts = [
    { tone: 'valid' as const, value: stats.valid, label: t('Valid') },
    { tone: 'empty' as const, value: stats.empty, label: t('Empty') },
    { tone: 'null' as const, value: stats.nulls, label: t('Null') },
  ];
  const tip = (
    <div>
      {parts.map(part => (
        <div key={part.tone}>
          {part.label}: {part.value.toLocaleString()} (
          {percent(part.value, stats.count)})
        </div>
      ))}
      <div>
        {t('Distinct')}: {stats.distinct.toLocaleString()}
      </div>
    </div>
  );
  return (
    <Tooltip title={tip}>
      <Flex vertical gap={2} data-test={`quality-${stats.name}`}>
        <Bar aria-hidden>
          {parts.map(
            part =>
              part.value > 0 && (
                <Segment
                  key={part.tone}
                  tone={part.tone}
                  style={{ flex: part.value }}
                />
              ),
          )}
        </Bar>
        <Typography.Text type="secondary" style={{ fontSize: 11 }}>
          {t(
            '%s valid · %s distinct',
            percent(stats.valid, stats.count),
            stats.distinct.toLocaleString(),
          )}
        </Typography.Text>
      </Flex>
    </Tooltip>
  );
}

const Distribution = styled.div`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: minmax(80px, max-content) 1fr max-content;
    gap: ${theme.sizeUnit}px ${theme.sizeUnit * 2}px;
    align-items: center;
    max-height: ${theme.sizeUnit * 80}px;
    overflow-y: auto;
  `}
`;

const Fill = styled.div`
  ${({ theme }) => css`
    height: ${theme.sizeUnit * 3}px;
    border-radius: ${theme.borderRadiusSM}px;
    background: ${theme.colorPrimary};
    min-width: 2px;
  `}
`;

const ValueLabel = styled(Typography.Text)`
  max-width: 240px;
`;

interface Row {
  key: string;
  label: string;
  count: number;
}

function Bars({ rows, total }: { rows: Row[]; total: number }) {
  const most = Math.max(1, ...rows.map(row => row.count));
  return (
    <Distribution>
      {rows.map(row => (
        <Fragment key={row.key}>
          <ValueLabel ellipsis={{ tooltip: row.label }}>{row.label}</ValueLabel>
          <div>
            <Fill style={{ width: `${(row.count / most) * 100}%` }} />
          </div>
          <Typography.Text type="secondary">
            {row.count.toLocaleString()} ({percent(row.count, total)})
          </Typography.Text>
        </Fragment>
      ))}
    </Distribution>
  );
}

interface ColumnProfilePanelProps {
  column: string;
  profile: ColumnProfile | null;
  loading: boolean;
  error: string | null;
}

/** Power Query's column profile: statistics and value distribution. */
export function ColumnProfilePanel({
  column,
  profile,
  loading,
  error,
}: ColumnProfilePanelProps) {
  if (error) return <Alert type="error" message={error} />;
  if (loading || !profile) return <Loading position="inline-centered" />;

  const stat = (label: string, value: string) => ({
    key: label,
    label,
    children: value,
  });
  const count = (n: number) =>
    `${n.toLocaleString()} (${percent(n, profile.count)})`;
  const items = [
    stat(t('Count'), profile.count.toLocaleString()),
    stat(t('Valid'), count(profile.valid)),
    stat(t('Empty'), count(profile.empty)),
    stat(t('Null'), count(profile.nulls)),
    stat(t('Distinct'), profile.distinct.toLocaleString()),
    stat(t('Unique'), profile.unique.toLocaleString()),
    stat(t('Min'), formatValue(profile.min)),
    stat(t('Max'), formatValue(profile.max)),
    ...(profile.mean !== null
      ? [stat(t('Mean'), formatValue(profile.mean))]
      : []),
  ];

  const rows: Row[] = profile.histogram
    ? profile.histogram.map((bin, index) => ({
        key: String(index),
        label:
          bin.start === bin.end
            ? formatValue(bin.start, 2)
            : `${formatValue(bin.start, 2)} – ${formatValue(bin.end, 2)}`,
        count: bin.count,
      }))
    : profile.top_values.map((item, index) => ({
        key: String(index),
        label: formatValue(item.value),
        count: item.count,
      }));

  return (
    <Flex gap="large" wrap="wrap" align="start" data-test="column-profile">
      <Flex vertical gap="small" flex="1 1 280px">
        <Typography.Text strong>
          {t('Column statistics: %s', column)}
        </Typography.Text>
        <Descriptions
          size="small"
          column={1}
          bordered
          items={items}
          labelStyle={{ width: 120 }}
        />
      </Flex>
      <Flex vertical gap="small" flex="2 1 360px">
        <Typography.Text strong>
          {profile.histogram
            ? t('Value distribution (ranges)')
            : profile.distinct > profile.top_values.length
              ? t(
                  'Value distribution (top %s of %s values)',
                  profile.top_values.length,
                  profile.distinct.toLocaleString(),
                )
              : t('Value distribution')}
        </Typography.Text>
        {rows.length ? (
          <Bars rows={rows} total={profile.count} />
        ) : (
          <Typography.Text type="secondary">{t('No values')}</Typography.Text>
        )}
      </Flex>
    </Flex>
  );
}
