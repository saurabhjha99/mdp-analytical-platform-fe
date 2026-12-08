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
import { css, styled, useTheme } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Drawer,
  Flex,
  Input,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { findPermission } from 'src/utils/findPermission';
import { askAgent, AgentAnswer } from 'src/features/agentLog/ask';
import {
  DashboardAgent,
  loadDashboardAgent,
} from 'src/features/dashboardAgent/api';
import AnswerView from './AnswerView';
import ApplyFiltersButton from './ApplyFiltersButton';
import FeedbackButtons from './FeedbackButtons';
import { AiAvatar, AiSparkle } from './AiSparkle';

/** The header's Ask button: the one AI action, on the brand gradient. */
const AskButton = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.sizeUnit * 1.5}px;
    height: ${theme.controlHeight}px;
    padding: 0 ${theme.sizeUnit * 3.5}px;
    border: none;
    border-radius: ${theme.controlHeight / 2}px;
    color: ${theme.colorWhite};
    font-weight: ${theme.fontWeightStrong};
    font-size: ${theme.fontSize}px;
    white-space: nowrap;
    cursor: pointer;
    background: linear-gradient(
      120deg,
      ${theme.colorPrimary},
      ${theme.colorPrimaryActive}
    );
    box-shadow: 0 2px 10px ${theme.colorPrimaryBorder};
    transition:
      box-shadow ${theme.motionDurationMid},
      transform ${theme.motionDurationMid};

    &:hover {
      box-shadow: 0 4px 16px ${theme.colorPrimaryBorderHover};
      transform: translateY(-1px);
    }
    &:focus-visible {
      outline: 2px solid ${theme.colorPrimaryBorderHover};
      outline-offset: 2px;
    }
  `}
`;

const Bubble = styled.div`
  ${({ theme }) => css`
    align-self: flex-end;
    max-width: 85%;
    padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
    border-radius: ${theme.borderRadiusLG}px ${theme.borderRadiusLG}px
      ${theme.borderRadiusXS}px ${theme.borderRadiusLG}px;
    color: ${theme.colorWhite};
    background: ${theme.colorPrimary};
    white-space: pre-line;
  `}
`;

const AnswerCard = styled.div`
  ${({ theme }) => css`
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 2}px;
    padding: ${theme.sizeUnit * 3}px;
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadiusXS}px ${theme.borderRadiusLG}px
      ${theme.borderRadiusLG}px ${theme.borderRadiusLG}px;
    background: ${theme.colorBgContainer};
    box-shadow: ${theme.boxShadowTertiary};
  `}
`;

const Suggestion = styled.button`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: ${theme.sizeUnit * 2}px;
    width: 100%;
    padding: ${theme.sizeUnit * 2.5}px ${theme.sizeUnit * 3}px;
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadiusLG}px;
    background: ${theme.colorBgContainer};
    color: ${theme.colorText};
    font-size: ${theme.fontSize}px;
    text-align: left;
    cursor: pointer;
    transition:
      border-color ${theme.motionDurationMid},
      background ${theme.motionDurationMid};

    .anticon {
      color: ${theme.colorTextTertiary};
    }
    &:hover {
      border-color: ${theme.colorPrimaryBorderHover};
      background: ${theme.colorPrimaryBg};
      .anticon {
        color: ${theme.colorPrimary};
      }
    }
  `}
`;

interface Turn {
  question: string;
  steps: string[];
  answer: AgentAnswer | null;
  error: string | null;
}

interface UserState {
  user: { roles?: Record<string, [string, string][]> };
}

/**
 * The "Ask" button on a dashboard and its chat panel (ag13). Shown only when
 * the dashboard's agent is switched on and the person may ask agents.
 */
export default function AskAgentButton({
  dashboardId,
}: {
  dashboardId: number;
}) {
  const theme = useTheme();
  const roles = useSelector((state: UserState) => state.user?.roles);
  const allowed = findPermission('can_read', 'Agents', roles);
  const [agent, setAgent] = useState<DashboardAgent | null>(null);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversation, setConversation] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!allowed || !dashboardId) return;
    loadDashboardAgent(dashboardId)
      .then(setAgent)
      .catch(() => setAgent(null));
  }, [allowed, dashboardId]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'end' });
  }, [turns]);

  if (!allowed || !agent?.enabled) return null;

  const update = (index: number, change: (turn: Turn) => Partial<Turn>) =>
    setTurns(current =>
      current.map((turn, i) =>
        i === index ? { ...turn, ...change(turn) } : turn,
      ),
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
          dashboard_id: dashboardId,
          question: asked,
          conversation_id: conversation,
        },
        step => update(index, turn => ({ steps: [...turn.steps, step] })),
      );
      update(index, () => ({ answer }));
      setConversation(answer.conversation_id);
    } catch (ex) {
      update(index, () => ({ error: (ex as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setTurns([]);
    setConversation(undefined);
  };

  return (
    <>
      <AskButton
        type="button"
        onClick={() => setOpen(true)}
        data-test="ask-agent-button"
        aria-label={agent.name}
        title={t('Ask AI about this dashboard')}
      >
        <AiSparkle size={15} />
        {t('Ask AI')}
      </AskButton>
      <Drawer
        title={
          <Flex align="center" gap={theme.sizeUnit * 3}>
            <AiAvatar size={34} />
            <Flex vertical>
              <Typography.Text strong>{agent.name}</Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('Answers from this dashboard’s data, with your access')}
              </Typography.Text>
            </Flex>
          </Flex>
        }
        open={open}
        onClose={() => setOpen(false)}
        width={480}
        destroyOnClose={false}
        footer={
          <Flex vertical gap={theme.sizeUnit * 2}>
            <Flex
              align="flex-end"
              gap={theme.sizeUnit * 2}
              css={css`
                padding: ${theme.sizeUnit * 1.5}px;
                border: 1px solid ${theme.colorBorder};
                border-radius: ${theme.borderRadiusLG}px;
                background: ${theme.colorBgContainer};
                &:focus-within {
                  border-color: ${theme.colorPrimary};
                  box-shadow: 0 0 0 2px ${theme.colorPrimaryBg};
                }
              `}
            >
              <Input.TextArea
                aria-label={t('Your question')}
                placeholder={
                  conversation
                    ? t('Ask a follow-up question')
                    : t('Ask a question about this dashboard')
                }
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
              <Button
                buttonStyle="primary"
                onClick={() => ask(question)}
                loading={busy}
                disabled={question.trim().length < 2}
                aria-label={t('Ask')}
                icon={<Icons.ArrowRightOutlined iconSize="m" />}
                css={css`
                  flex: none;
                  border-radius: 50%;
                  width: ${theme.controlHeight}px;
                  padding: 0;
                `}
              />
            </Flex>
            <Flex justify="space-between" align="center">
              <Button
                buttonStyle="link"
                buttonSize="small"
                onClick={restart}
                disabled={busy || !turns.length}
                icon={<Icons.PlusOutlined iconSize="s" />}
              >
                {t('New conversation')}
              </Button>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('Enter to send · Shift+Enter for a new line')}
              </Typography.Text>
            </Flex>
          </Flex>
        }
      >
        <Flex vertical gap={theme.sizeUnit * 5}>
          {!turns.length && (
            <Flex vertical gap={theme.sizeUnit * 4}>
              <Flex
                vertical
                align="center"
                gap={theme.sizeUnit * 2}
                css={css`
                  padding: ${theme.sizeUnit * 6}px ${theme.sizeUnit * 4}px;
                  border-radius: ${theme.borderRadiusLG}px;
                  text-align: center;
                  background: linear-gradient(
                    180deg,
                    ${theme.colorPrimaryBg},
                    ${theme.colorBgContainer}
                  );
                `}
              >
                <AiAvatar size={48} />
                <Typography.Title level={5} style={{ margin: 0 }}>
                  {t('Ask anything about this dashboard')}
                </Typography.Title>
                <Typography.Text type="secondary">
                  {t(
                    'Answers come from this dashboard’s data, with your access. Check important figures before you rely on them.',
                  )}
                </Typography.Text>
              </Flex>
              {!!agent.sample_questions.length && (
                <Flex vertical gap={theme.sizeUnit * 2}>
                  <Typography.Text
                    type="secondary"
                    strong
                    style={{ fontSize: 12, letterSpacing: 0.4 }}
                  >
                    {t('TRY ASKING')}
                  </Typography.Text>
                  {agent.sample_questions.map(q => (
                    <Suggestion
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      aria-label={q}
                    >
                      <span>{q}</span>
                      <Icons.ArrowRightOutlined iconSize="s" />
                    </Suggestion>
                  ))}
                </Flex>
              )}
            </Flex>
          )}
          {turns.map((turn, i) => (
            <Flex
              key={i}
              vertical
              gap={theme.sizeUnit * 3}
              data-test="agent-chat-turn"
            >
              <Bubble>{turn.question}</Bubble>
              <Flex gap={theme.sizeUnit * 2} align="flex-start">
                <AiAvatar size={26} />
                <AnswerCard>
                  {!turn.answer && !turn.error && (
                    <output
                      css={css`
                        display: flex;
                        flex-direction: column;
                        gap: ${theme.sizeUnit}px;
                      `}
                    >
                      {(turn.steps.length
                        ? turn.steps
                        : [t('Reading the question')]
                      ).map((step, j, all) => (
                        <Typography.Text
                          type="secondary"
                          key={j}
                          css={css`
                            display: flex;
                            align-items: center;
                            gap: ${theme.sizeUnit * 2}px;
                          `}
                        >
                          {j === all.length - 1 ? (
                            <Icons.LoadingOutlined iconSize="s" />
                          ) : (
                            <Icons.CheckCircleOutlined
                              iconSize="s"
                              iconColor={theme.colorSuccess}
                            />
                          )}
                          {step}
                        </Typography.Text>
                      ))}
                    </output>
                  )}
                  {turn.error && <Alert type="error" message={turn.error} />}
                  {turn.answer && <AnswerView answer={turn.answer} />}
                  {!!turn.answer?.apply_filters?.length && (
                    <ApplyFiltersButton filters={turn.answer.apply_filters} />
                  )}
                  {turn.answer?.message_id && (
                    <FeedbackButtons messageId={turn.answer.message_id} />
                  )}
                </AnswerCard>
              </Flex>
            </Flex>
          ))}
          <div ref={end} />
        </Flex>
      </Drawer>
    </>
  );
}
