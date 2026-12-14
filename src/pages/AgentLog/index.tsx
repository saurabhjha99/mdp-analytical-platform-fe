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
import { useCallback, useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Flex,
  Loading,
  Modal,
  Select,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import SubMenu from 'src/features/home/SubMenu';
import { seconds, STATUS, thousands } from 'src/features/agentLog/format';
import {
  AgentLog as Log,
  AnswerStatus,
  LogMessage,
  LogStep,
  loadLog,
  loadMessage,
} from 'src/features/agentLog/api';
import { ensureAppRoot } from 'src/utils/navigationUtils';

const Layout = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 6}px;
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 6}px;
    .log-panel {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
    }
    .log-kpis {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: ${theme.sizeUnit * 4}px;
    }
    .log-kpi-value {
      font-size: ${theme.fontSizeHeading3}px;
      font-weight: ${theme.fontWeightStrong};
      line-height: 1.2;
    }
    .log-panel .ant-table-tbody > tr > td.ant-table-cell {
      white-space: normal;
      overflow-wrap: anywhere;
    }
  `}
`;

const RANGES = [
  { value: 1, label: t('Last 24 hours') },
  { value: 7, label: t('Last 7 days') },
  { value: 30, label: t('Last 30 days') },
  { value: 90, label: t('Last 90 days') },
];

export { seconds, STATUS, thousands };

const money = (n: number | null) => (n === null ? '—' : n.toFixed(2));
const when = (iso: string) => new Date(`${iso}Z`).toLocaleString();
const percent = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : '—';

function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: string | number;
  note?: string;
}) {
  return (
    <div className="log-panel" data-test="agent-log-kpi">
      <Typography.Text type="secondary">{label}</Typography.Text>
      <div className="log-kpi-value">{value}</div>
      {note && <Typography.Text type="secondary">{note}</Typography.Text>}
    </div>
  );
}

function Details({
  message,
  onClose,
}: {
  message: LogMessage;
  onClose: () => void;
}) {
  const [steps, setSteps] = useState<LogStep[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadMessage(message.uuid)
      .then(found => setSteps(found.steps))
      .catch(e => setError((e as Error).message));
  }, [message.uuid]);
  const figures = message.answer.figures ?? [];
  return (
    <Modal
      show
      onHide={onClose}
      title={message.question}
      hideFooter
      width={820}
      name={t('Agent question')}
    >
      <Flex vertical gap="middle">
        <Flex gap="small" wrap align="center">
          <Tag color={STATUS[message.status].color}>
            {STATUS[message.status].label}
          </Tag>
          <Typography.Text type="secondary">
            {message.user} · {message.dashboard ?? message.dashboard_id} ·{' '}
            {when(message.created_on)} · {seconds(message.milliseconds)} ·{' '}
            {message.model}
          </Typography.Text>
        </Flex>
        {message.text && <Typography.Text>{message.text}</Typography.Text>}
        {figures.length > 0 && (
          <Typography.Text type="secondary">
            {figures
              .map(f => `${f.label}: ${f.value} (${f.query_id})`)
              .join(' · ')}
          </Typography.Text>
        )}
        {message.error && <Alert type="warning" message={message.error} />}
        <Typography.Text strong>{t('Steps')}</Typography.Text>
        {error && <Alert type="error" message={error} />}
        {!steps && !error && <Loading position="inline-centered" />}
        {steps?.length === 0 && (
          <Typography.Text type="secondary">
            {t('No tools were called.')}
          </Typography.Text>
        )}
        {steps?.map((step, i) => (
          <Flex key={i} vertical gap={4} data-test="agent-log-step">
            <Flex justify="space-between" gap="small">
              <Typography.Text strong>
                {i + 1}. {step.tool}
              </Typography.Text>
              <Typography.Text type="secondary">
                {seconds(step.milliseconds)}
              </Typography.Text>
            </Flex>
            <Typography.Text code style={{ wordBreak: 'break-word' }}>
              {JSON.stringify(step.arguments.request ?? step.arguments)}
            </Typography.Text>
            {step.ok ? (
              <Typography.Text type="secondary">
                {t('%s rows', step.rows)}
              </Typography.Text>
            ) : (
              <Typography.Text type="danger">{step.error}</Typography.Text>
            )}
          </Flex>
        ))}
      </Flex>
    </Modal>
  );
}

/** Every question people asked agents, with tokens and cost (ag06). */
export default function AgentLog() {
  const [days, setDays] = useState(7);
  const [status, setStatus] = useState<AnswerStatus | 'all'>('all');
  const [rating, setRating] = useState<'up' | 'down' | 'all'>('all');
  const [log, setLog] = useState<Log | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<LogMessage | null>(null);

  const refresh = useCallback(() => {
    loadLog(
      days,
      status === 'all' ? undefined : status,
      rating === 'all' ? undefined : rating,
    )
      .then(setLog)
      .catch(e => setError((e as Error).message));
  }, [days, status, rating]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  let content;
  if (error) content = <Alert type="error" message={error} />;
  else if (!log) content = <Loading position="inline-centered" />;
  else {
    const { summary, today } = log;
    content = (
      <>
        <div className="log-kpis">
          <Kpi label={t('Questions')} value={thousands(summary.questions)} />
          <Kpi
            label={t('Answered')}
            value={percent(summary.answered, summary.questions)}
            note={t('%s of %s', summary.answered, summary.questions)}
          />
          <Kpi
            label={t("Couldn't answer")}
            value={summary.cannot_answer}
            note={t('Data missing or not approved')}
          />
          <Kpi label={t('Failed')} value={summary.failed} />
          <Kpi label={t('Typical time')} value={seconds(summary.median_ms)} />
          <Kpi
            label={t('Rated helpful')}
            value={summary.helpful}
            note={t('Not helpful: %s', summary.not_helpful)}
          />
          <Kpi
            label={t('Tokens')}
            value={thousands(summary.input_tokens + summary.output_tokens)}
            note={t(
              '%s in, %s out',
              thousands(summary.input_tokens),
              thousands(summary.output_tokens),
            )}
          />
          <Kpi
            label={t('Cost')}
            value={money(summary.cost)}
            note={
              summary.cost === null
                ? t('Set token prices in Admin console > AI')
                : undefined
            }
          />
          <Kpi
            label={t('Tokens today')}
            value={thousands(today.tokens)}
            note={
              today.limit
                ? t('Limit for everyone: %s', thousands(today.limit))
                : t('No daily limit')
            }
          />
        </div>
        <div className="log-panel">
          <Table<LogMessage>
            size={TableSize.Small}
            rowKey="uuid"
            data={log.messages}
            defaultPageSize={20}
            locale={{ emptyText: t('No questions in this period.') }}
            columns={[
              {
                title: t('When'),
                key: 'when',
                width: 170,
                render: (_, m) => when(m.created_on),
              },
              {
                title: t('Person'),
                key: 'user',
                dataIndex: 'user',
                width: 120,
              },
              {
                title: t('Question'),
                key: 'question',
                render: (_, m) => (
                  <Flex vertical>
                    <Typography.Link onClick={() => setOpen(m)}>
                      {m.question}
                    </Typography.Link>
                    <Typography.Text type="secondary">
                      {m.dashboard ?? m.dashboard_id}
                    </Typography.Text>
                  </Flex>
                ),
              },
              {
                title: t('Outcome'),
                key: 'status',
                width: 140,
                render: (_, m) => (
                  <Tag color={STATUS[m.status].color}>
                    {STATUS[m.status].label}
                  </Tag>
                ),
              },
              {
                title: t('Time'),
                key: 'ms',
                width: 70,
                render: (_, m) => seconds(m.milliseconds),
              },
              {
                title: t('Tokens'),
                key: 'tokens',
                width: 90,
                render: (_, m) => thousands(m.input_tokens + m.output_tokens),
              },
              {
                title: t('Cost'),
                key: 'cost',
                width: 70,
                render: (_, m) => money(m.cost),
              },
              {
                title: t('Rating'),
                key: 'feedback',
                width: 140,
                render: (_, m) =>
                  m.feedback === null ? (
                    '—'
                  ) : (
                    <Flex vertical>
                      <Tag color={m.feedback === 1 ? 'success' : 'warning'}>
                        {m.feedback === 1 ? t('Helpful') : t('Not helpful')}
                      </Tag>
                      {m.feedback_note && (
                        <Typography.Text type="secondary">
                          {m.feedback_note}
                        </Typography.Text>
                      )}
                    </Flex>
                  ),
              },
            ]}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <SubMenu name={t('Agent log')} />
      <Layout>
        <Flex justify="space-between" align="center" wrap gap="small">
          <Typography.Text type="secondary">
            {t(
              'Every question people asked agents, what each agent did, and what it cost. Query results are not kept.',
            )}
          </Typography.Text>
          <Flex gap="small">
            <div style={{ width: 150 }}>
              <Select
                ariaLabel={t('Rating')}
                value={rating}
                onChange={value => {
                  setLog(null);
                  setRating(value as 'up' | 'down' | 'all');
                }}
                options={[
                  { value: 'all', label: t('Any rating') },
                  { value: 'up', label: t('Helpful') },
                  { value: 'down', label: t('Not helpful') },
                ]}
                sortComparator={() => 0}
              />
            </div>
            <div style={{ width: 170 }}>
              <Select
                ariaLabel={t('Outcome')}
                value={status}
                onChange={value => {
                  setLog(null);
                  setStatus(value as AnswerStatus | 'all');
                }}
                options={[
                  { value: 'all', label: t('Every outcome') },
                  ...Object.entries(STATUS).map(([value, s]) => ({
                    value,
                    label: s.label,
                  })),
                ]}
                sortComparator={() => 0}
              />
            </div>
            <div style={{ width: 170 }}>
              <Select
                ariaLabel={t('Period')}
                value={days}
                onChange={value => {
                  setLog(null);
                  setDays(Number(value));
                }}
                options={RANGES}
                sortComparator={() => 0}
              />
            </div>
            <Button
              buttonStyle="secondary"
              href={ensureAppRoot('/agentlog/ask/')}
            >
              {t('Ask an agent')}
            </Button>
            <Button
              buttonStyle="secondary"
              onClick={() => {
                setLog(null);
                refresh();
              }}
            >
              {t('Reload')}
            </Button>
          </Flex>
        </Flex>
        {content}
      </Layout>
      {open && <Details message={open} onClose={() => setOpen(null)} />}
    </>
  );
}
