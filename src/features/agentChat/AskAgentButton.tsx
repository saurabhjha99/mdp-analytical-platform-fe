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
import { useTheme } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Drawer,
  Flex,
  Input,
  Loading,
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
      <Button
        buttonStyle="secondary"
        onClick={() => setOpen(true)}
        icon={<Icons.CommentOutlined iconSize="m" />}
        data-test="ask-agent-button"
        aria-label={agent.name}
      >
        {t('Ask')}
      </Button>
      <Drawer
        title={agent.name}
        open={open}
        onClose={() => setOpen(false)}
        width={460}
        destroyOnClose={false}
        footer={
          <Flex vertical gap={theme.sizeUnit * 2}>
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
              autoSize={{ minRows: 2, maxRows: 5 }}
              maxLength={1000}
              disabled={busy}
            />
            <Flex justify="space-between">
              <Button
                buttonStyle="link"
                onClick={restart}
                disabled={busy || !turns.length}
              >
                {t('New conversation')}
              </Button>
              <Button
                buttonStyle="primary"
                onClick={() => ask(question)}
                loading={busy}
                disabled={question.trim().length < 2}
              >
                {t('Ask')}
              </Button>
            </Flex>
          </Flex>
        }
      >
        <Flex vertical gap={theme.sizeUnit * 4}>
          {!turns.length && (
            <Flex vertical gap={theme.sizeUnit * 2}>
              <Typography.Text type="secondary">
                {t(
                  'Answers come from this dashboard’s data, with your access. Check important figures before you rely on them.',
                )}
              </Typography.Text>
              {agent.sample_questions.map(q => (
                <Button
                  key={q}
                  buttonStyle="secondary"
                  onClick={() => ask(q)}
                  style={{
                    justifyContent: 'flex-start',
                    whiteSpace: 'normal',
                    height: 'auto',
                    textAlign: 'left',
                  }}
                >
                  {q}
                </Button>
              ))}
            </Flex>
          )}
          {turns.map((turn, i) => (
            <Flex
              key={i}
              vertical
              gap={theme.sizeUnit * 2}
              data-test="agent-chat-turn"
            >
              <Typography.Text strong>{turn.question}</Typography.Text>
              {!turn.answer &&
                !turn.error &&
                turn.steps.map((step, j) => (
                  <Typography.Text type="secondary" key={j}>
                    {step}…
                  </Typography.Text>
                ))}
              {!turn.answer && !turn.error && <Loading position="inline" />}
              {turn.error && <Alert type="error" message={turn.error} />}
              {turn.answer && <AnswerView answer={turn.answer} />}
              {!!turn.answer?.apply_filters?.length && (
                <ApplyFiltersButton filters={turn.answer.apply_filters} />
              )}
              {turn.answer?.message_id && (
                <FeedbackButtons messageId={turn.answer.message_id} />
              )}
            </Flex>
          ))}
          <div ref={end} />
        </Flex>
      </Drawer>
    </>
  );
}
