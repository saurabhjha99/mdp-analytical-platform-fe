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
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  AsyncSelect,
  Button,
  Flex,
  Input,
  Loading,
  Typography,
} from '@superset-ui/core/components';
import SubMenu from 'src/features/home/SubMenu';
import {
  AgentAnswer,
  askAgent,
  searchDashboards,
} from 'src/features/agentLog/ask';
import AnswerView from 'src/features/agentChat/AnswerView';

const Layout = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 6}px;
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 4}px;
    max-width: 1100px;
    .ask-panel {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
    }
  `}
`;

interface Turn {
  question: string;
  steps: string[];
  answer: AgentAnswer | null;
  error: string | null;
}

/** Admins ask a dashboard's agent and watch each step (ag08). */
export default function AgentAsk() {
  const [dashboardId, setDashboardId] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversation, setConversation] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const update = (index: number, change: Partial<Turn>) =>
    setTurns(current =>
      current.map((turn, i) => (i === index ? { ...turn, ...change } : turn)),
    );

  const ask = async () => {
    if (!dashboardId || question.trim().length < 2) return;
    const index = turns.length;
    const asked = question.trim();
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
        step =>
          setTurns(current =>
            current.map((turn, i) =>
              i === index ? { ...turn, steps: [...turn.steps, step] } : turn,
            ),
          ),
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

  return (
    <>
      <SubMenu name={t('Ask an agent')} />
      <Layout>
        <Typography.Text type="secondary">
          {t(
            'Ask a dashboard’s agent a question and see each step it takes. Questions are logged in the Agent log. Only datasets approved for AI are used.',
          )}{' '}
          <Typography.Link href="/agentlog/">
            {t('Open the Agent log')}
          </Typography.Link>
        </Typography.Text>
        <div className="ask-panel">
          <Flex vertical gap="small">
            <div style={{ maxWidth: 420 }}>
              <AsyncSelect
                ariaLabel={t('Dashboard')}
                placeholder={t('Choose a dashboard')}
                options={searchDashboards}
                onChange={value => {
                  restart();
                  setDashboardId(
                    Number(
                      typeof value === 'object' && value
                        ? (value as { value: number }).value
                        : value,
                    ),
                  );
                }}
              />
            </div>
            <Input.TextArea
              aria-label={t('Question')}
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
                  ask();
                }
              }}
              autoSize={{ minRows: 2, maxRows: 5 }}
              maxLength={1000}
            />
            <Flex gap="small">
              <Button
                buttonStyle="primary"
                onClick={ask}
                loading={busy}
                disabled={!dashboardId || question.trim().length < 2}
              >
                {t('Ask')}
              </Button>
              <Button
                buttonStyle="secondary"
                onClick={restart}
                disabled={busy || !turns.length}
              >
                {t('New conversation')}
              </Button>
            </Flex>
          </Flex>
        </div>
        {turns.map((turn, i) => (
          <div className="ask-panel" key={i} data-test="agent-turn">
            <Flex vertical gap="small">
              <Typography.Text strong>{turn.question}</Typography.Text>
              {turn.steps.map((step, j) => (
                <Typography.Text type="secondary" key={j}>
                  {j + 1}. {step}
                </Typography.Text>
              ))}
              {!turn.answer && !turn.error && <Loading position="inline" />}
              {turn.error && <Alert type="error" message={turn.error} />}
              {turn.answer && <AnswerView answer={turn.answer} details />}
            </Flex>
          </div>
        ))}
      </Layout>
    </>
  );
}
