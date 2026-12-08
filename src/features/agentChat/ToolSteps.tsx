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
import { ReactNode, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, keyframes, styled, useTheme } from '@apache-superset/core/theme';
import { Icons } from '@superset-ui/core/components/Icons';
import { AgentStep } from 'src/features/agentLog/ask';
import { ai } from './aiTheme';
import { AiSparkle } from './AiSparkle';

const appear = keyframes`
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
`;

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 ${ai.glow}; }
  70% { box-shadow: 0 0 0 6px rgba(124, 58, 237, 0); }
  100% { box-shadow: 0 0 0 0 rgba(124, 58, 237, 0); }
`;

const Card = styled.div<{ failed: boolean }>`
  ${({ theme, failed }) => css`
    position: relative;
    border: 1px solid ${failed ? '#F5C2C2' : ai.line};
    border-radius: ${theme.sizeUnit * 2.5}px;
    background: ${failed ? ai.dangerTint : '#fff'};
    animation: ${appear} 240ms ease-out;
    overflow: hidden;
    transition: border-color 160ms;
    &:hover {
      border-color: ${failed ? '#EFA3A3' : '#C9C1F7'};
    }
  `}
`;

const Row = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
    width: 100%;
    padding: ${theme.sizeUnit * 1.5}px ${theme.sizeUnit * 2}px;
    border: none;
    background: transparent;
    color: ${ai.text};
    font-size: ${theme.fontSizeSM}px;
    text-align: left;
    cursor: pointer;
    &:disabled {
      cursor: default;
    }
  `}
`;

const ToolIcon = styled.span<{ running?: boolean }>`
  ${({ theme, running }) => css`
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: ${theme.sizeUnit * 6}px;
    height: ${theme.sizeUnit * 6}px;
    border-radius: ${theme.sizeUnit * 2}px;
    color: ${ai.violet};
    background: ${ai.tint};
    ${
      running &&
      css`
        animation: ${pulse} 1.4s infinite;
      `
    }
  `}
`;

const Badge = styled.span<{ tone: 'running' | 'done' | 'failed' }>`
  ${({ theme, tone }) => css`
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: ${theme.sizeUnit}px;
    margin-left: auto;
    padding: 0 ${theme.sizeUnit * 2}px;
    border-radius: 999px;
    font-size: ${theme.fontSizeSM - 1}px;
    font-weight: 500;
    line-height: ${theme.sizeUnit * 5}px;
    white-space: nowrap;
    color: ${{ running: ai.violet, done: ai.success, failed: ai.danger }[tone]};
    background: ${
      {
        running: ai.tint,
        done: ai.successTint,
        failed: '#fff',
      }[tone]
    };
  `}
`;

const Details = styled.dl`
  ${({ theme }) => css`
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: ${theme.sizeUnit}px ${theme.sizeUnit * 3}px;
    margin: 0;
    padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
    border-top: 1px dashed ${ai.line};
    background: ${ai.surface};
    font-size: ${theme.fontSizeSM}px;
    dt {
      color: ${ai.muted};
    }
    dd {
      color: ${ai.text};
    }
    dd {
      margin: 0;
      font-family: ${theme.fontFamilyCode};
      word-break: break-word;
    }
  `}
`;

const TOOLS: Record<string, { label: string; icon: ReactNode }> = {
  query_dataset: {
    label: t('Query dataset'),
    icon: <Icons.DatabaseOutlined iconSize="s" />,
  },
  get_chart_data: {
    label: t('Read chart'),
    icon: <Icons.BarChartOutlined iconSize="s" />,
  },
  explain_change: {
    label: t('Explain change'),
    icon: <Icons.FunctionOutlined iconSize="s" />,
  },
  forecast: {
    label: t('Forecast'),
    icon: <Icons.LineChartOutlined iconSize="s" />,
  },
  set_filters: {
    label: t('Dashboard filters'),
    icon: <Icons.FilterOutlined iconSize="s" />,
  },
};

const LABELS: Record<string, string> = {
  dataset_id: t('Dataset'),
  identifier: t('Chart'),
  metrics: t('Metrics'),
  columns: t('Group by'),
  filters: t('Filters'),
  time_column: t('Date column'),
  time_range: t('Period'),
  order_by: t('Order by'),
  order_desc: t('Descending'),
  row_limit: t('Row limit'),
  metric: t('Metric'),
  before: t('Before'),
  after: t('After'),
  dimensions: t('Dimensions'),
  grain: t('Grain'),
  horizon: t('Periods ahead'),
};

const show = (value: unknown): string => {
  if (Array.isArray(value)) {
    return value
      .map(v => (v && typeof v === 'object' ? JSON.stringify(v) : String(v)))
      .join(', ');
  }
  if (value && typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const seconds = (ms?: number) =>
  ms === undefined ? '' : `${(ms / 1000).toFixed(ms < 1000 ? 2 : 1)}s`;

function StepCard({ step }: { step: AgentStep }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const tool = step.tool ? TOOLS[step.tool] : undefined;
  const entries = Object.entries(step.arguments ?? {}).filter(
    ([, v]) =>
      v !== null &&
      v !== undefined &&
      v !== '' &&
      !(Array.isArray(v) && !v.length),
  );
  const expandable = entries.length > 0 || Boolean(step.error);

  return (
    <Card failed={step.status === 'failed'} data-test="agent-tool-step">
      <Row
        type="button"
        onClick={() => setOpen(o => !o)}
        disabled={!expandable}
        aria-expanded={expandable ? open : undefined}
      >
        <ToolIcon running={step.status === 'running'}>
          {tool?.icon ?? <AiSparkle size={12} />}
        </ToolIcon>
        <span
          css={css`
            min-width: 0;
            display: flex;
            flex-direction: column;
          `}
        >
          {step.tool && (
            <span
              css={css`
                color: ${ai.muted};
                font-size: ${theme.fontSizeSM - 2}px;
                font-weight: 600;
                letter-spacing: 0.4px;
                text-transform: uppercase;
              `}
            >
              {tool?.label ?? step.tool}
            </span>
          )}
          <span>{step.text}</span>
        </span>
        {step.status === 'running' && (
          <Badge tone="running">
            <Icons.LoadingOutlined iconSize="s" />
            {t('Running')}
          </Badge>
        )}
        {step.status === 'done' && step.tool && (
          <Badge tone="done">
            {step.rows === 1 ? t('1 row') : t('%s rows', step.rows ?? 0)}
            {step.milliseconds !== undefined &&
              ` · ${seconds(step.milliseconds)}`}
          </Badge>
        )}
        {step.status === 'failed' && (
          <Badge tone="failed">{t('Refused')}</Badge>
        )}
        {expandable &&
          (open ? (
            <Icons.DownOutlined iconSize="xs" />
          ) : (
            <Icons.RightOutlined iconSize="xs" />
          ))}
      </Row>
      {open && (
        <Details>
          {entries.map(([key, value]) => (
            <div key={key} style={{ display: 'contents' }}>
              <dt>{LABELS[key] ?? key}</dt>
              <dd>{show(value)}</dd>
            </div>
          ))}
          {step.error && (
            <div style={{ display: 'contents' }}>
              <dt>{t('Why')}</dt>
              <dd style={{ color: ai.danger }}>{step.error}</dd>
            </div>
          )}
        </Details>
      )}
    </Card>
  );
}

/**
 * The agent's tool calls: live while it works, then folded into a
 * "Used N tools" line above the answer that opens again on click.
 */
export default function ToolSteps({
  steps,
  done,
}: {
  steps: AgentStep[];
  done: boolean;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const calls = steps.filter(s => s.tool);
  if (done && !calls.length) return null;
  const total = calls.reduce((sum, s) => sum + (s.milliseconds ?? 0), 0);
  const list = (
    <div
      css={css`
        display: flex;
        flex-direction: column;
        gap: ${theme.sizeUnit * 1.5}px;
      `}
    >
      {(done ? calls : steps).map((step, i) => (
        <StepCard key={step.id ?? i} step={step} />
      ))}
    </div>
  );
  if (!done) return list;
  return (
    <div
      css={css`
        display: flex;
        flex-direction: column;
        gap: ${theme.sizeUnit * 1.5}px;
      `}
    >
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        css={css`
          display: inline-flex;
          align-self: flex-start;
          align-items: center;
          gap: ${theme.sizeUnit * 1.5}px;
          padding: 0;
          border: none;
          background: transparent;
          color: ${ai.muted};
          font-size: ${theme.fontSizeSM}px;
          font-weight: 500;
          cursor: pointer;
          &:hover {
            color: ${ai.violet};
          }
        `}
      >
        {open ? (
          <Icons.DownOutlined iconSize="xs" />
        ) : (
          <Icons.RightOutlined iconSize="xs" />
        )}
        {calls.length === 1
          ? t('Used 1 tool')
          : t('Used %s tools', calls.length)}
        {total > 0 && ` · ${seconds(total)}`}
      </button>
      {open && list}
    </div>
  );
}
