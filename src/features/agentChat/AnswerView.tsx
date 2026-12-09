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
import { t } from '@apache-superset/core/translation';
import { useTheme } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import { Flex, Table, Tag, Typography } from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { AgentAnswer, AgentQuery } from 'src/features/agentLog/ask';
import { seconds, STATUS, thousands } from 'src/features/agentLog/format';

const MAX_ROWS = 20;
const MAX_BARS = 12;

const NUMERIC = /^-?\d+(\.\d+)?$/;

/** Numbers (and numbers sent as text) with thousands separators. */
export const show = (value: unknown) => {
  if (typeof value === 'number') return thousands(value);
  const text = String(value ?? '');
  return NUMERIC.test(text) ? thousands(Number(text)) : text;
};

export function Rows({ query }: { query: AgentQuery }) {
  // Every row's keys, in first-seen order: later rows may add columns
  // (a forecast's estimates have low and high, its actuals don't).
  const columns = [...new Set(query.rows.flatMap(row => Object.keys(row)))];
  return (
    <Table<Record<string, unknown>>
      size={TableSize.Small}
      rowKey={(_, i) => String(i)}
      data={query.rows.slice(0, MAX_ROWS)}
      usePagination={false}
      // Scroll sideways rather than cut numbers off in a narrow panel.
      scroll={{ x: 'max-content' }}
      columns={columns.map(name => ({
        title: name,
        key: name,
        render: (_, row) => (
          <span style={{ whiteSpace: 'nowrap' }}>{show(row[name])}</span>
        ),
      }))}
    />
  );
}

/** Horizontal bars for one measure by one category (the answer's chart). */
export function Bars({
  query,
  x,
  y,
}: {
  query: AgentQuery;
  x: string;
  y: string;
}) {
  const theme = useTheme();
  const rows = query.rows
    .filter(r => typeof r[y] === 'number')
    .slice(0, MAX_BARS);
  const top = Math.max(...rows.map(r => Math.abs(r[y] as number)), 0);
  if (!rows.length || !top) return <Rows query={query} />;
  return (
    <ul
      aria-label={t('Chart')}
      style={{
        listStyle: 'none',
        margin: 0,
        padding: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: theme.sizeUnit,
      }}
    >
      {rows.map((row, i) => (
        <li
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: theme.sizeUnit * 2,
          }}
        >
          <Typography.Text
            ellipsis
            style={{ width: '32%', flex: 'none' }}
            title={show(row[x])}
          >
            {show(row[x])}
          </Typography.Text>
          <div style={{ flex: 1 }}>
            <div
              style={{
                width: `${(Math.abs(row[y] as number) / top) * 100}%`,
                minWidth: 2,
                height: theme.sizeUnit * 3,
                background: theme.colorPrimary,
                borderRadius: theme.borderRadiusXS,
              }}
            />
          </div>
          <Typography.Text style={{ width: '22%', textAlign: 'right' }}>
            {show(row[y])}
          </Typography.Text>
        </li>
      ))}
    </ul>
  );
}

/**
 * An agent's answer: outcome, text, figures, and the data behind it (a chart
 * or a table). ``details`` adds each query's arguments and the model's usage,
 * for admins.
 */
export default function AnswerView({
  answer,
  details = false,
}: {
  answer: AgentAnswer;
  details?: boolean;
}) {
  const theme = useTheme();
  // A proposal's preview rows belong to its card, not the answer.
  const previews = new Set((answer.proposals ?? []).map(p => p.query_id));
  const shown =
    answer.queries.find(
      q => q.id === answer.chart?.query_id && q.rows.length,
    ) ?? answer.queries.find(q => q.rows.length && !previews.has(q.id));
  const { chart } = answer;
  // Unlabelled figures only back the grounding check (plain-text answers).
  const labelled = answer.figures.filter(f => f.label);
  const x = chart?.x;
  const y = chart?.y?.[0];
  const asBars =
    !!chart &&
    (chart.type === 'bar' || chart.type === 'line') &&
    chart.query_id === shown?.id;
  return (
    <Flex vertical gap={theme.sizeUnit * 2}>
      <Flex gap={theme.sizeUnit * 2} align="baseline" wrap="wrap">
        {(details || answer.status !== 'answered') && (
          <Tag color={STATUS[answer.status].color}>
            {STATUS[answer.status].label}
          </Tag>
        )}
        <Typography.Text style={{ whiteSpace: 'pre-line' }}>
          {answer.text}
        </Typography.Text>
      </Flex>
      {labelled.length > 0 && (
        <Flex gap={theme.sizeUnit} wrap="wrap">
          {labelled.map(f => (
            <Tag key={`${f.label}-${f.query_id}`}>
              {f.label}: {show(f.value)}
              {details ? ` (${f.query_id})` : ''}
            </Tag>
          ))}
        </Flex>
      )}
      {details && answer.error && (
        <Alert type="warning" message={answer.error} />
      )}
      {shown &&
        (asBars && x && y ? (
          <Bars query={shown} x={x} y={y} />
        ) : (
          <Rows query={shown} />
        ))}
      {details &&
        answer.queries.map(q => (
          <Typography.Text type="secondary" key={q.id}>
            {q.id} · {q.tool} ·{' '}
            <Typography.Text code style={{ wordBreak: 'break-word' }}>
              {JSON.stringify(q.arguments.request ?? q.arguments)}
            </Typography.Text>{' '}
            · {t('%s rows', q.row_count)}
          </Typography.Text>
        ))}
      {details && (
        <Typography.Text type="secondary">
          {t(
            '%s · %s tokens in, %s out · %s · %s tool calls',
            answer.usage.model,
            thousands(answer.usage.input_tokens),
            thousands(answer.usage.output_tokens),
            seconds(answer.usage.milliseconds),
            answer.usage.tool_calls,
          )}
        </Typography.Text>
      )}
    </Flex>
  );
}
