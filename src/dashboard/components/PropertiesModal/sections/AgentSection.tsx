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
import {
  Flex,
  Input,
  Select,
  Switch,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { DashboardAgent, MAX_SAMPLES } from 'src/features/dashboardAgent/api';

export interface AgentSectionProps {
  agent: DashboardAgent;
  onChange: (agent: DashboardAgent) => void;
}

/**
 * Whether viewers can ask this dashboard's agent, what it's called, what the
 * author tells it, and the sample questions viewers see (ag11).
 */
export default function AgentSection({ agent, onChange }: AgentSectionProps) {
  const theme = useTheme();
  const approved = agent.datasets.filter(d => d.approved);
  const set = (change: Partial<DashboardAgent>) =>
    onChange({ ...agent, ...change });

  return (
    <Flex vertical gap={theme.sizeUnit * 3}>
      <Flex align="center" gap={theme.sizeUnit * 2}>
        <Switch
          checked={agent.enabled}
          disabled={!approved.length && !agent.enabled}
          onChange={enabled => set({ enabled })}
          aria-label={t('Viewers can ask this dashboard')}
        />
        <Typography.Text strong>
          {t('Viewers can ask this dashboard')}
        </Typography.Text>
      </Flex>
      <Typography.Text type="secondary">
        {t(
          'An agent answers questions from the datasets below that are approved for AI, with each person’s own access. Approve datasets in the dataset editor’s AI tab.',
        )}
      </Typography.Text>
      <Flex gap={theme.sizeUnit} wrap="wrap">
        {agent.datasets.map(d => (
          <Tag key={d.uuid} color={d.approved ? 'success' : 'default'}>
            {d.name}: {d.approved ? t('approved for AI') : t('not approved')}
          </Tag>
        ))}
      </Flex>
      {!approved.length && (
        <Alert
          type="info"
          message={t('No dataset on this dashboard is approved for AI yet.')}
        />
      )}
      <Flex vertical gap={theme.sizeUnit}>
        <Typography.Text>{t('Name viewers see')}</Typography.Text>
        <Input
          aria-label={t('Agent name')}
          value={agent.name}
          maxLength={100}
          onChange={e => set({ name: e.target.value })}
        />
      </Flex>
      <Flex vertical gap={theme.sizeUnit}>
        <Typography.Text>{t('Instructions for the agent')}</Typography.Text>
        <Input.TextArea
          aria-label={t('Instructions for the agent')}
          value={agent.instructions}
          maxLength={4000}
          showCount
          autoSize={{ minRows: 3, maxRows: 8 }}
          placeholder={t(
            'What this dashboard is for and how to answer: for example, who reads it, the units to use, terms people use.',
          )}
          onChange={e => set({ instructions: e.target.value })}
        />
      </Flex>
      <Flex vertical gap={theme.sizeUnit}>
        <Typography.Text>
          {t('Sample questions (up to %s)', MAX_SAMPLES)}
        </Typography.Text>
        <Select
          ariaLabel={t('Sample questions')}
          mode="multiple"
          allowNewOptions
          value={agent.sample_questions}
          options={agent.sample_questions.map(q => ({ value: q, label: q }))}
          onChange={value =>
            set({
              sample_questions: (value as string[]).slice(0, MAX_SAMPLES),
            })
          }
          placeholder={t('Type a question and press Enter')}
        />
      </Flex>
    </Flex>
  );
}
