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
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import {
  css,
  keyframes,
  styled,
  SupersetTheme,
  ThemeProvider,
  useTheme,
} from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  AntdThemeProvider,
  Drawer,
  Input,
  Select,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { findPermission } from 'src/utils/findPermission';
import {
  askAgent,
  AgentAnswer,
  AgentStep,
  loadChartAgent,
  loadReportsAgent,
  loadAskableDatasets,
  AskableDataset,
} from 'src/features/agentLog/ask';
import { loadDashboardAgent } from 'src/features/dashboardAgent/api';
import AnswerView from './AnswerView';
import ApplyFiltersButton from './ApplyFiltersButton';
import ProposalCard from './ProposalCard';
import ReportLinks from './ReportLinks';
import FeedbackButtons from './FeedbackButtons';
import ToolSteps from './ToolSteps';
import { AiAvatar, AiSparkle } from './AiSparkle';
import { ai, aiGradient, aiHeaderGradient } from './aiTheme';

const sheen = keyframes`
  from { transform: translateX(-120%) skewX(-20deg); }
  to { transform: translateX(260%) skewX(-20deg); }
`;

const rise = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;

/** The header's Ask AI button: the one AI action, with its own look. */
const AskButton = styled.button`
  ${({ theme }) => css`
    position: relative;
    overflow: hidden;
    display: inline-flex;
    align-items: center;
    gap: ${theme.sizeUnit * 1.5}px;
    height: ${theme.controlHeight}px;
    padding: 0 ${theme.sizeUnit * 4}px;
    border: none;
    border-radius: 999px;
    color: #fff;
    font-weight: 600;
    font-size: ${theme.fontSize}px;
    letter-spacing: 0.2px;
    white-space: nowrap;
    cursor: pointer;
    background: ${aiGradient};
    box-shadow:
      0 6px 18px ${ai.glow},
      inset 0 1px 0 rgba(255, 255, 255, 0.25);
    transition:
      box-shadow 200ms,
      transform 200ms;

    &::after {
      content: '';
      position: absolute;
      inset: 0;
      width: 40%;
      background: linear-gradient(
        90deg,
        transparent,
        rgba(255, 255, 255, 0.35),
        transparent
      );
      transform: translateX(-120%) skewX(-20deg);
    }
    &:hover {
      transform: translateY(-1px);
      box-shadow:
        0 10px 24px ${ai.glow},
        inset 0 1px 0 rgba(255, 255, 255, 0.25);
    }
    &:hover::after {
      animation: ${sheen} 900ms ease;
    }
    &:focus-visible {
      outline: 2px solid ${ai.violet};
      outline-offset: 2px;
    }
  `}
`;

const Bubble = styled.div`
  ${({ theme }) => css`
    align-self: flex-end;
    max-width: 85%;
    padding: ${theme.sizeUnit * 2.5}px ${theme.sizeUnit * 3.5}px;
    border-radius: 16px 16px 4px 16px;
    color: #fff;
    background: ${aiGradient};
    box-shadow: 0 4px 14px ${ai.glow};
    white-space: pre-line;
    animation: ${rise} 220ms ease-out;
  `}
`;

const AnswerCard = styled.div`
  ${({ theme }) => css`
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 3}px;
    padding: ${theme.sizeUnit * 3.5}px;
    border: 1px solid ${ai.line};
    border-radius: 4px 16px 16px 16px;
    background: #fff;
    color: ${ai.text};
    box-shadow: 0 2px 10px rgba(30, 27, 75, 0.06);
    animation: ${rise} 220ms ease-out;

    .ant-tag {
      border: none;
      border-radius: 999px;
      padding: 1px ${theme.sizeUnit * 2.5}px;
      color: ${ai.inkSoft};
      background: ${ai.tint};
      font-weight: 500;
    }
    .ant-table-thead > tr > th {
      background: ${ai.surface};
      color: ${ai.muted};
      font-weight: 600;
    }
  `}
`;

const Suggestion = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2.5}px;
    width: 100%;
    padding: ${theme.sizeUnit * 3}px ${theme.sizeUnit * 3.5}px;
    border: 1px solid ${ai.line};
    border-radius: 12px;
    background: #fff;
    color: ${ai.text};
    font-size: ${theme.fontSize}px;
    text-align: left;
    cursor: pointer;
    transition:
      border-color 160ms,
      box-shadow 160ms,
      transform 160ms;

    .lead {
      display: inline-flex;
      color: ${ai.violet};
    }
    .go {
      margin-left: auto;
      color: ${ai.muted};
      transition: transform 160ms;
    }
    &:hover {
      border-color: #c9c1f7;
      box-shadow: 0 6px 16px rgba(79, 70, 229, 0.12);
      transform: translateY(-1px);
      .go {
        color: ${ai.violet};
        transform: translateX(3px);
      }
    }
  `}
`;

const Composer = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: flex-end;
    gap: ${theme.sizeUnit * 2}px;
    padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 2}px
      ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
    border: 1px solid ${ai.line};
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 4px 16px rgba(30, 27, 75, 0.06);
    transition:
      border-color 160ms,
      box-shadow 160ms;
    &:focus-within {
      border-color: ${ai.violet};
      box-shadow:
        0 0 0 4px ${ai.tint},
        0 4px 16px rgba(30, 27, 75, 0.06);
    }
    textarea.ant-input {
      padding: ${theme.sizeUnit}px 0;
      color: ${ai.text};
      background: transparent;
      box-shadow: none;
    }
  `}
`;

const Send = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: ${theme.sizeUnit * 9}px;
    height: ${theme.sizeUnit * 9}px;
    border: none;
    border-radius: 12px;
    color: #fff;
    background: ${aiGradient};
    box-shadow: 0 4px 12px ${ai.glow};
    cursor: pointer;
    transition:
      opacity 160ms,
      transform 160ms;
    &:hover:not(:disabled) {
      transform: translateY(-1px);
    }
    &:disabled {
      cursor: default;
      opacity: 0.35;
      box-shadow: none;
    }
  `}
`;

const LinkButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.sizeUnit}px;
    padding: 0;
    border: none;
    background: transparent;
    color: ${ai.violet};
    font-size: ${theme.fontSizeSM}px;
    font-weight: 500;
    cursor: pointer;
    &:disabled {
      color: ${ai.muted};
      opacity: 0.6;
      cursor: default;
    }
  `}
`;

/** The panel's own theme: violet wherever Superset would use its primary. */
const panelTheme = (outer: SupersetTheme): SupersetTheme => ({
  ...outer,
  colorPrimary: ai.violet,
  colorPrimaryHover: ai.indigo,
  colorPrimaryActive: ai.inkSoft,
  colorPrimaryBg: ai.tint,
  colorPrimaryBgHover: ai.tint,
  colorPrimaryBorder: ai.line,
  colorPrimaryBorderHover: '#C9C1F7',
  colorPrimaryText: ai.violet,
  colorLink: ai.violet,
  colorLinkHover: ai.indigo,
});

const antdPanelTheme = {
  inherit: true,
  token: {
    colorPrimary: ai.violet,
    colorLink: ai.violet,
    colorInfo: ai.violet,
    borderRadius: 10,
  },
};

interface Turn {
  question: string;
  steps: AgentStep[];
  answer: AgentAnswer | null;
  error: string | null;
}

interface UserState {
  user: { roles?: Record<string, [string, string][]> };
}

/**
 * The "Ask AI" button and its chat panel: on a dashboard (ag13), or in the
 * chart editor for one chart (ag22). With ``reports``, the same chat fills the
 * Ask reports page and answers across every report the person can see (ag23).
 * Shown only when the agent can answer there and the person may ask agents.
 */
interface PanelAgent {
  name: string;
  sample_questions: string[];
}

const COPY = {
  dashboard: {
    title: t('Ask AI about this dashboard'),
    placeholder: t('Ask about this dashboard…'),
    online: t('Online · answers from this dashboard, with your access'),
    intro: t(
      'Answers come from this dashboard’s data, with your access. Check important figures before you rely on them.',
    ),
  },
  chart: {
    title: t('Ask AI about this chart'),
    placeholder: t('Ask about this chart…'),
    online: t('Online · answers from this chart, with your access'),
    intro: t(
      'Answers come from this chart’s data, with your access. Check important figures before you rely on them.',
    ),
  },
  reports: {
    title: t('Ask AI'),
    placeholder: t('Ask about any report, or ask for a new one…'),
    online: t('Online · answers from every report you can see'),
    intro: t(
      'Ask a question, find a report, or ask for a change or a new chart. Answers use only data approved for AI, with your access. Check important figures before you rely on them.',
    ),
  },
};

const PageFrame = styled.section`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    width: calc(100% - ${theme.sizeUnit * 12}px);
    max-width: 920px;
    min-height: calc(100vh - ${theme.sizeUnit * 32}px);
    margin: ${theme.sizeUnit * 6}px auto;
    border: 1px solid ${ai.line};
    border-radius: 20px;
    overflow: hidden;
    background: ${ai.surface};
    box-shadow: 0 20px 50px -30px rgba(43, 32, 120, 0.35);
    .ask-body {
      flex: 1;
    }
    .ask-scope {
      display: flex;
      align-items: center;
      gap: ${theme.sizeUnit * 3}px;
      padding: ${theme.sizeUnit * 3}px ${theme.sizeUnit * 5}px;
      border-bottom: 1px solid ${ai.line};
      color: ${ai.muted};
      font-weight: 600;
      white-space: nowrap;
    }
    .ask-composer {
      position: sticky;
      bottom: 0;
      padding: ${theme.sizeUnit * 3}px ${theme.sizeUnit * 5}px
        ${theme.sizeUnit * 4}px;
      border-top: 1px solid ${ai.line};
      background: ${ai.surface};
    }
  `}
`;

/** The author's sample questions, led by a dashboard summary (ai01). */
const withSummary = (questions: string[]): string[] => {
  const summary = t('Summarize this dashboard');
  const asked = questions.some(
    q => q.trim().toLowerCase() === summary.toLowerCase(),
  );
  return asked ? questions : [summary, ...questions];
};

export default function AskAgentButton({
  dashboardId,
  chartId,
  reports = false,
}: {
  dashboardId?: number;
  chartId?: number;
  reports?: boolean;
}) {
  const theme = useTheme();
  const roles = useSelector((state: UserState) => state.user?.roles);
  const allowed = findPermission('can_read', 'Agents', roles);
  const [agent, setAgent] = useState<PanelAgent | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  // Ask database (ag24): the page can be pinned to one approved dataset.
  const [datasets, setDatasets] = useState<AskableDataset[]>([]);
  const [datasetId, setDatasetId] = useState<number | undefined>(() => {
    const asked = Number(
      new URLSearchParams(window.location.search).get('dataset'),
    );
    return reports && asked > 0 ? asked : undefined;
  });
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversation, setConversation] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!allowed) return;
    if (reports) {
      loadReportsAgent()
        .then(found => {
          setAgent(
            found.available
              ? { name: t('Ask AI'), sample_questions: found.sample_questions }
              : null,
          );
          setReason(found.reason);
        })
        .catch(ex => setReason((ex as Error).message));
      loadAskableDatasets()
        .then(setDatasets)
        .catch(() => setDatasets([]));
    } else if (chartId) {
      loadChartAgent(chartId)
        .then(chart =>
          setAgent(
            chart.available
              ? {
                  name: t('Chart assistant'),
                  sample_questions: chart.sample_questions,
                }
              : null,
          ),
        )
        .catch(() => setAgent(null));
    } else if (dashboardId) {
      loadDashboardAgent(dashboardId)
        .then(found =>
          setAgent(
            found.enabled
              ? {
                  name: found.name,
                  sample_questions: withSummary(found.sample_questions),
                }
              : null,
          ),
        )
        .catch(() => setAgent(null));
    }
  }, [allowed, dashboardId, chartId, reports]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [turns]);

  if (reports && !agent) {
    if (!allowed) {
      return (
        <Alert type="info" message={t('You don’t have access to Ask AI.')} />
      );
    }
    return reason ? <Alert type="info" message={reason} /> : null;
  }
  if (!allowed || !agent) return null;
  const onChart = !!chartId;
  const pinned = datasets.find(d => d.id === datasetId);
  const copy = pinned
    ? {
        title: t('Ask AI about %s', pinned.name),
        placeholder: t('Ask about %s…', pinned.name),
        online: t(
          'Online · answers from %s only, with your access',
          pinned.name,
        ),
        intro: t(
          'Answers come only from the %s dataset, with your access. Check important figures before you rely on them.',
          pinned.name,
        ),
      }
    : COPY[reports ? 'reports' : onChart ? 'chart' : 'dashboard'];

  const update = (index: number, change: Partial<Turn>) =>
    setTurns(current =>
      current.map((turn, i) => (i === index ? { ...turn, ...change } : turn)),
    );

  const ask = async (text: string) => {
    const asked = text.trim();
    if (asked.length < 2 || busy) return;
    const index = turns.length;
    setTurns(current => [
      ...current,
      { question: asked, steps: [], answer: null, error: null },
    ]);
    setQuestion('');
    setBusy(true);
    try {
      const answer = await askAgent(
        {
          ...(reports
            ? pinned
              ? { dataset_id: pinned.id }
              : {}
            : onChart
              ? { chart_id: chartId }
              : { dashboard_id: dashboardId }),
          question: asked,
          conversation_id: conversation,
        },
        steps => update(index, { steps }),
      );
      update(index, { answer });
      setConversation(answer.conversation_id);
    } catch (ex) {
      update(index, { error: (ex as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setTurns([]);
    setConversation(undefined);
  };

  const unit = theme.sizeUnit;

  const header = (
    <div
      css={css`
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        gap: ${unit * 3}px;
        padding: ${unit * 4}px ${unit * 4}px ${unit * 4}px ${unit * 5}px;
        color: #fff;
        background: ${aiHeaderGradient};
      `}
    >
      <AiAvatar size={38} ring />
      <div
        css={css`
          display: flex;
          flex-direction: column;
          min-width: 0;
        `}
      >
        <span
          css={css`
            font-size: ${theme.fontSizeLG}px;
            font-weight: 600;
          `}
        >
          {agent.name}
        </span>
        <span
          css={css`
            display: inline-flex;
            align-items: center;
            gap: ${unit * 1.5}px;
            font-size: ${theme.fontSizeSM - 1}px;
            color: rgba(255, 255, 255, 0.72);
          `}
        >
          <span
            css={css`
              width: 7px;
              height: 7px;
              border-radius: 50%;
              background: #34d399;
              box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.25);
            `}
          />
          {copy.online}
        </span>
      </div>
      {!reports && (
        <button
          type="button"
          aria-label={t('Close')}
          onClick={() => setOpen(false)}
          css={css`
            margin-left: auto;
            display: inline-flex;
            padding: ${unit * 1.5}px;
            border: none;
            border-radius: 8px;
            color: rgba(255, 255, 255, 0.8);
            background: rgba(255, 255, 255, 0.08);
            cursor: pointer;
            &:hover {
              background: rgba(255, 255, 255, 0.18);
              color: #fff;
            }
          `}
        >
          <Icons.CloseOutlined iconSize="m" />
        </button>
      )}
    </div>
  );

  const footer = (
    <div
      css={css`
        display: flex;
        flex-direction: column;
        gap: ${unit * 2}px;
      `}
    >
      <Composer>
        <Input.TextArea
          aria-label={t('Your question')}
          placeholder={conversation ? t('Ask a follow-up…') : copy.placeholder}
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onPressEnter={e => {
            if (!e.shiftKey) {
              e.preventDefault();
              ask(question);
            }
          }}
          autoSize={{ minRows: 1, maxRows: 5 }}
          maxLength={1000}
          disabled={busy}
          variant="borderless"
        />
        <Send
          type="button"
          aria-label={t('Ask')}
          onClick={() => ask(question)}
          disabled={busy || question.trim().length < 2}
        >
          {busy ? (
            <Icons.LoadingOutlined iconSize="m" iconColor="#fff" />
          ) : (
            <Icons.ArrowRightOutlined iconSize="m" iconColor="#fff" />
          )}
        </Send>
      </Composer>
      <div
        css={css`
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: ${ai.muted};
          font-size: ${theme.fontSizeSM - 1}px;
        `}
      >
        <LinkButton
          type="button"
          onClick={restart}
          disabled={busy || !turns.length}
        >
          <Icons.PlusOutlined iconSize="s" />
          {t('New conversation')}
        </LinkButton>
        <span>{t('Enter to send · Shift+Enter for a new line')}</span>
      </div>
    </div>
  );

  const body = (
    <div
      css={css`
        display: flex;
        flex-direction: column;
        gap: ${unit * 6}px;
        padding: ${unit * 5}px;
      `}
    >
      {!turns.length && (
        <div
          css={css`
            display: flex;
            flex-direction: column;
            gap: ${unit * 5}px;
            animation: ${rise} 260ms ease-out;
          `}
        >
          <div
            css={css`
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: ${unit * 2}px;
              padding: ${unit * 8}px ${unit * 5}px ${unit * 6}px;
              border: 1px solid ${ai.line};
              border-radius: 20px;
              text-align: center;
              background:
                radial-gradient(
                  120% 80% at 50% 0%,
                  ${ai.tint} 0%,
                  rgba(255, 255, 255, 0) 70%
                ),
                #fff;
            `}
          >
            <AiAvatar size={54} />
            <span
              css={css`
                margin-top: ${unit * 2}px;
                font-size: ${theme.fontSizeHeading4}px;
                font-weight: 700;
                color: ${ai.ink};
              `}
            >
              {t('What would you like to know?')}
            </span>
            <span
              css={css`
                max-width: 340px;
                color: ${ai.muted};
              `}
            >
              {copy.intro}
            </span>
          </div>
          {!!agent.sample_questions.length && (
            <div
              css={css`
                display: flex;
                flex-direction: column;
                gap: ${unit * 2}px;
              `}
            >
              <span
                css={css`
                  color: ${ai.muted};
                  font-size: ${theme.fontSizeSM - 1}px;
                  font-weight: 700;
                  letter-spacing: 0.8px;
                  text-transform: uppercase;
                `}
              >
                {t('Try asking')}
              </span>
              {agent.sample_questions.map(q => (
                <Suggestion
                  key={q}
                  type="button"
                  onClick={() => ask(q)}
                  aria-label={q}
                >
                  <span className="lead">
                    <AiSparkle size={14} />
                  </span>
                  <span>{q}</span>
                  <span className="go">
                    <Icons.ArrowRightOutlined iconSize="s" />
                  </span>
                </Suggestion>
              ))}
            </div>
          )}
        </div>
      )}
      {turns.map((turn, i) => (
        <div
          key={i}
          data-test="agent-chat-turn"
          css={css`
            display: flex;
            flex-direction: column;
            gap: ${unit * 3}px;
          `}
        >
          <Bubble>{turn.question}</Bubble>
          <div
            css={css`
              display: flex;
              align-items: flex-start;
              gap: ${unit * 2.5}px;
            `}
          >
            <AiAvatar size={28} />
            <AnswerCard>
              {!turn.answer && !turn.error ? (
                <output
                  css={css`
                    display: flex;
                    flex-direction: column;
                    gap: ${unit * 2}px;
                  `}
                >
                  <span
                    css={css`
                      display: inline-flex;
                      align-items: center;
                      gap: ${unit * 2}px;
                      color: ${ai.muted};
                      font-weight: 500;
                    `}
                  >
                    <Icons.LoadingOutlined iconSize="s" iconColor={ai.violet} />
                    {turn.steps.length
                      ? t('Working on it')
                      : t('Reading the question')}
                  </span>
                  <ToolSteps steps={turn.steps} done={false} />
                </output>
              ) : (
                <ToolSteps steps={turn.steps} done />
              )}
              {turn.error && <Alert type="error" message={turn.error} />}
              {turn.answer && <AnswerView answer={turn.answer} />}
              {!!turn.answer?.reports?.length && (
                <ReportLinks reports={turn.answer.reports} />
              )}
              {turn.answer?.proposals?.map(proposal => (
                <ProposalCard
                  key={proposal.id ?? proposal.query_id}
                  proposal={proposal}
                  inEditor={onChart}
                  preview={turn.answer?.queries.find(
                    q => q.id === proposal.query_id,
                  )}
                />
              ))}
              {!onChart && !!turn.answer?.apply_filters?.length && (
                <ApplyFiltersButton filters={turn.answer.apply_filters} />
              )}
              {turn.answer?.message_id && (
                <FeedbackButtons messageId={turn.answer.message_id} />
              )}
            </AnswerCard>
          </div>
        </div>
      ))}
      <div ref={end} />
    </div>
  );

  if (reports) {
    return (
      <ThemeProvider theme={panelTheme}>
        <AntdThemeProvider theme={antdPanelTheme}>
          <PageFrame data-test="ask-reports">
            {header}
            {datasets.length > 0 && (
              <div className="ask-scope">
                <span>{t('Ask about')}</span>
                <Select
                  ariaLabel={t('Ask about')}
                  value={pinned ? pinned.id : 0}
                  options={[
                    { value: 0, label: t('All reports you can see') },
                    ...datasets.map(d => ({
                      value: d.id,
                      label: t('Dataset: %s', d.name),
                    })),
                  ]}
                  onChange={value => {
                    const id = Number(value);
                    restart();
                    setDatasetId(id > 0 ? id : undefined);
                  }}
                  disabled={busy}
                  css={css`
                    min-width: 280px;
                  `}
                />
              </div>
            )}
            <div className="ask-body">{body}</div>
            <div className="ask-composer">{footer}</div>
          </PageFrame>
        </AntdThemeProvider>
      </ThemeProvider>
    );
  }

  return (
    <>
      <AskButton
        type="button"
        onClick={() => setOpen(true)}
        data-test="ask-agent-button"
        aria-label={agent.name}
        title={copy.title}
      >
        <AiSparkle size={15} />
        {t('Ask AI')}
      </AskButton>
      <ThemeProvider theme={panelTheme}>
        <AntdThemeProvider theme={antdPanelTheme}>
          <Drawer
            open={open}
            onClose={() => setOpen(false)}
            width={500}
            destroyOnClose={false}
            closable={false}
            title={null}
            styles={{
              header: { display: 'none' },
              body: { padding: 0, background: ai.surface },
              footer: {
                padding: `${unit * 3}px ${unit * 4}px ${unit * 4}px`,
                borderTop: `1px solid ${ai.line}`,
                background: ai.surface,
              },
            }}
            footer={footer}
          >
            {header}
            {body}
          </Drawer>
        </AntdThemeProvider>
      </ThemeProvider>
    </>
  );
}
