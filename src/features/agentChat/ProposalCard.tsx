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
import { css, styled, useTheme } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import { Button, Flex, Tag, Typography } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { postFormData } from 'src/explore/exploreUtils/formData';
import { navigateTo, openInNewTab } from 'src/utils/navigationUtils';
import {
  AgentProposal,
  AgentQuery,
  discardProposal,
  saveProposal,
  SavedProposal,
} from 'src/features/agentLog/ask';
import { Rows } from './AnswerView';
import { ai } from './aiTheme';

const Card = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 2.5}px;
    padding: ${theme.sizeUnit * 3}px;
    border: 1px solid ${ai.line};
    border-left: 3px solid ${ai.violet};
    border-radius: 12px;
    background: ${ai.surface};
  `}
`;

const SAVED_AS: Record<SavedProposal['saved_as'], string> = {
  in_place: t('Saved to this chart. Undo it from the chart’s version history.'),
  copy: t('Saved as your own copy; the original report is unchanged.'),
  new: t('Saved as a new chart of yours.'),
};

/**
 * A chart change or new chart the agent proposes (ag21): what changes, the
 * preview numbers, and Save / Open in editor / Discard. Nothing is saved
 * until the person presses Save. In the chart editor (ag22) the editor action
 * is "Apply in editor": the proposal loads into the open editor, whose own
 * Save (overwrite or Save as) does the saving.
 */
export default function ProposalCard({
  proposal,
  preview,
  inEditor = false,
}: {
  proposal: AgentProposal;
  preview?: AgentQuery;
  inEditor?: boolean;
}) {
  const theme = useTheme();
  const [state, setState] = useState<'open' | 'saving' | 'saved' | 'discarded'>(
    'open',
  );
  const [saved, setSaved] = useState<SavedProposal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const changes = proposal.summary.split('; ').filter(Boolean);

  const save = async () => {
    if (!proposal.id) return;
    setState('saving');
    setError(null);
    try {
      setSaved(await saveProposal(proposal.id));
      setState('saved');
    } catch (ex) {
      setError((ex as Error).message);
      setState('open');
    }
  };

  const discard = async () => {
    if (proposal.id) await discardProposal(proposal.id).catch(() => undefined);
    setState('discarded');
  };

  const openInEditor = async () => {
    try {
      const key = await postFormData(
        proposal.dataset_id,
        'table',
        proposal.form_data,
        proposal.chart_id ?? undefined,
      );
      const chart = proposal.chart_id ? `&slice_id=${proposal.chart_id}` : '';
      const url = `/explore/?form_data_key=${key}${chart}`;
      if (inEditor) navigateTo(url, { assign: true });
      else openInNewTab(url);
    } catch {
      setError(t('The chart editor could not open this proposal.'));
    }
  };

  if (state === 'discarded') {
    return (
      <Typography.Text type="secondary">
        {t('Proposal discarded.')}
      </Typography.Text>
    );
  }

  return (
    <Card data-test="agent-proposal">
      <Flex align="center" gap={theme.sizeUnit * 2}>
        <Icons.EditOutlined iconSize="m" iconColor={ai.violet} />
        <Typography.Text strong>
          {proposal.kind === 'new' ? t('New chart') : t('Change to')}:{' '}
          {proposal.title}
        </Typography.Text>
      </Flex>
      <Flex gap={theme.sizeUnit} wrap="wrap">
        {changes.map(change => (
          <Tag key={change}>{change}</Tag>
        ))}
      </Flex>
      {preview && preview.rows.length > 0 && <Rows query={preview} />}
      {error && <Alert type="error" message={error} />}
      {state === 'saved' && saved ? (
        <Flex align="center" gap={theme.sizeUnit * 2} wrap="wrap">
          <Icons.CheckCircleOutlined iconSize="m" iconColor={ai.success} />
          <Typography.Text>{SAVED_AS[saved.saved_as]}</Typography.Text>
          <Button buttonStyle="link" onClick={() => openInNewTab(saved.url)}>
            {t('Open chart')}
          </Button>
        </Flex>
      ) : (
        <Flex gap={theme.sizeUnit * 2} wrap="wrap">
          <Button
            buttonStyle="primary"
            onClick={save}
            loading={state === 'saving'}
            disabled={!proposal.id}
          >
            {t('Save')}
          </Button>
          <Button buttonStyle="secondary" onClick={openInEditor}>
            {inEditor ? t('Apply in editor') : t('Open in editor')}
          </Button>
          <Button buttonStyle="link" onClick={discard}>
            {t('Discard')}
          </Button>
        </Flex>
      )}
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t(
          'Editors change the report itself; anyone else gets their own copy. You are responsible for what you save.',
        )}
      </Typography.Text>
    </Card>
  );
}
