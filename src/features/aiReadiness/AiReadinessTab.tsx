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
import { useCallback, useEffect, useMemo, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { useTheme } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Checkbox,
  Flex,
  Input,
  InputNumber,
  Loading,
  Select,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import { openInNewTab } from 'src/utils/navigationUtils';
import {
  addVerifiedAnswer,
  AiField,
  AiReadiness,
  datasetUuid as loadDatasetUuid,
  deleteVerifiedAnswer,
  describeQuery,
  draftWithAi,
  FieldChange,
  loadReadiness,
  saveReadiness,
} from './api';

type Edit = Omit<FieldChange, 'kind' | 'name'>;
const keyOf = (f: { kind: string; name: string }) => `${f.kind}:${f.name}`;

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

export interface AiReadinessTabProps {
  datasetId: number;
}

/**
 * What agents may use from this dataset, and what they're told about it:
 * the "Approved for AI" switch, instructions, synonyms, AI descriptions,
 * fields hidden from AI and verified answers. Saved on its own, apart from
 * the dataset.
 */
export default function AiReadinessTab({ datasetId }: AiReadinessTabProps) {
  const theme = useTheme();
  const { addDangerToast, addSuccessToast } = useToasts();
  const [datasetUuid, setDatasetUuid] = useState('');
  const [data, setData] = useState<AiReadiness | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [suggested, setSuggested] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [question, setQuestion] = useState('');
  const [metrics, setMetrics] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState<string[]>([]);
  const [rowLimit, setRowLimit] = useState<number | null>(null);
  const [note, setNote] = useState('');

  const reset = useCallback((result: AiReadiness) => {
    setData(result);
    setApproved(result.approved);
    setInstructions(result.instructions);
    setEdits({});
    setSuggested(new Set());
  }, []);

  useEffect(() => {
    loadDatasetUuid(datasetId)
      .then(uuid => {
        setDatasetUuid(uuid);
        return loadReadiness(uuid);
      })
      .then(reset)
      .catch((ex: Error) => setLoadError(ex.message));
  }, [datasetId, reset]);

  const field = useCallback(
    (f: AiField): AiField => ({ ...f, ...edits[keyOf(f)] }) as AiField,
    [edits],
  );
  const change = (f: AiField, edit: Edit) =>
    setEdits(current => ({
      ...current,
      [keyOf(f)]: { ...current[keyOf(f)], ...edit },
    }));

  const changes = useMemo((): FieldChange[] => {
    if (!data) return [];
    return data.fields.flatMap(f => {
      const edit = edits[keyOf(f)];
      if (!edit) return [];
      const out: FieldChange = { kind: f.kind, name: f.name };
      if (edit.synonyms !== undefined && !sameList(edit.synonyms, f.synonyms)) {
        out.synonyms = edit.synonyms;
      }
      if (
        edit.ai_description !== undefined &&
        edit.ai_description !== f.ai_description
      ) {
        out.ai_description = edit.ai_description;
      }
      if (edit.hidden !== undefined && edit.hidden !== f.hidden) {
        out.hidden = edit.hidden;
      }
      return Object.keys(out).length > 2 ? [out] : [];
    });
  }, [data, edits]);

  const dirty =
    !!data &&
    (approved !== data.approved ||
      instructions !== data.instructions ||
      changes.length > 0);

  const labels = useMemo(
    () =>
      Object.fromEntries(
        (data?.fields ?? []).map(f => [f.name, f.label || f.name]),
      ),
    [data],
  );
  const visible = (kind: 'metric' | 'column') =>
    (data?.fields ?? [])
      .filter(f => f.kind === kind && !field(f).hidden)
      .map(f => ({ value: f.name, label: f.label || f.name }));

  const save = async () => {
    setSaving(true);
    try {
      const result = await saveReadiness(datasetUuid, {
        approved,
        instructions,
        fields: changes,
      });
      reset(result);
      addSuccessToast(t('AI settings saved.'));
    } catch (ex) {
      addDangerToast((ex as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const draft = async () => {
    if (!data) return;
    setDrafting(true);
    try {
      const suggestions = await draftWithAi(datasetUuid);
      const byKey = new Map(data.fields.map(f => [keyOf(f), f]));
      const marked = new Set<string>();
      setEdits(current => {
        const next = { ...current };
        suggestions.forEach(s => {
          const f = byKey.get(keyOf(s));
          if (!f) return;
          const now = { ...f, ...next[keyOf(f)] };
          const edit: Edit = { ...next[keyOf(f)] };
          // Fill only what's empty: never overwrite the author's words.
          if (s.description && !now.description && !now.ai_description) {
            edit.ai_description = s.description;
          }
          if (s.synonyms.length && !(now.synonyms ?? []).length) {
            edit.synonyms = s.synonyms;
          }
          if (Object.keys(edit).length) {
            next[keyOf(f)] = edit;
            marked.add(keyOf(f));
          }
        });
        return next;
      });
      setSuggested(marked);
      addSuccessToast(
        t('Review the suggested descriptions and synonyms, then save.'),
      );
    } catch (ex) {
      addDangerToast((ex as Error).message);
    } finally {
      setDrafting(false);
    }
  };

  const addAnswer = async () => {
    try {
      await addVerifiedAnswer(datasetUuid, {
        question,
        note,
        query: {
          metrics,
          columns: groupBy,
          ...(rowLimit ? { row_limit: rowLimit } : {}),
          ...(groupBy.length && metrics.length
            ? { order_by: [metrics[0]], order_desc: true }
            : {}),
        },
      });
      setQuestion('');
      setMetrics([]);
      setGroupBy([]);
      setRowLimit(null);
      setNote('');
      const result = await loadReadiness(datasetUuid);
      setData(result);
    } catch (ex) {
      addDangerToast((ex as Error).message);
    }
  };

  const removeAnswer = async (answerUuid: string) => {
    try {
      await deleteVerifiedAnswer(datasetUuid, answerUuid);
      setData(await loadReadiness(datasetUuid));
    } catch (ex) {
      addDangerToast((ex as Error).message);
    }
  };

  if (loadError) {
    return <Alert type="error" message={loadError} />;
  }
  if (!data) {
    return <Loading position="inline-centered" />;
  }

  const blocking = data.problems.filter(p => p.blocking);
  const advice = data.problems.filter(p => !p.blocking);

  return (
    <Flex
      vertical
      gap={theme.sizeUnit * 4}
      style={{ padding: `${theme.sizeUnit * 2}px 0` }}
    >
      <Flex align="center" gap={theme.sizeUnit * 3} wrap="wrap">
        <Switch
          checked={approved}
          onChange={setApproved}
          aria-label={t('Approved for AI')}
        />
        <Typography.Text strong>{t('Approved for AI')}</Typography.Text>
        <Tag color={data.ready ? 'success' : 'error'}>
          {data.ready ? t('Ready') : t('Not ready')}
        </Tag>
        <Flex gap={theme.sizeUnit * 2} style={{ marginLeft: 'auto' }}>
          {data.approved && !dirty && (
            <Button
              buttonStyle="link"
              onClick={() => openInNewTab(`/ask/?dataset=${datasetId}`)}
            >
              {t('Ask about this dataset')}
            </Button>
          )}
          <Button buttonStyle="secondary" loading={drafting} onClick={draft}>
            {t('Draft with AI')}
          </Button>
          <Button
            buttonStyle="primary"
            disabled={!dirty}
            loading={saving}
            onClick={save}
          >
            {t('Save AI settings')}
          </Button>
        </Flex>
      </Flex>
      <Typography.Text type="secondary">
        {t(
          'Agents answer questions only from datasets approved here, using only the fields you leave visible. These settings are saved separately from the dataset.',
        )}
      </Typography.Text>

      {blocking.length > 0 && (
        <Alert
          type="error"
          message={t("Can't be approved yet")}
          description={blocking.map(p => p.message).join(' ')}
        />
      )}
      {advice.length > 0 && (
        <Alert
          type="info"
          message={t('To improve answers')}
          description={
            <ul style={{ margin: 0, paddingLeft: theme.sizeUnit * 4 }}>
              {advice.map(p => (
                <li key={p.code}>
                  {p.message}
                  {p.names.length > 0 &&
                    ` ${p.names.map(n => labels[n] || n).join(', ')}`}
                </li>
              ))}
            </ul>
          }
        />
      )}

      <Flex vertical gap={theme.sizeUnit}>
        <Typography.Text strong>{t('Instructions')}</Typography.Text>
        <Input.TextArea
          aria-label={t('Instructions')}
          value={instructions}
          onChange={e => setInstructions(e.target.value)}
          maxLength={4000}
          showCount
          autoSize={{ minRows: 3, maxRows: 8 }}
          placeholder={t(
            'What the dataset covers, how to read it, and rules agents must follow. For example: one row per order; turnover counts executed orders only.',
          )}
        />
      </Flex>

      <Flex vertical gap={theme.sizeUnit}>
        <Typography.Text strong>{t('Fields')}</Typography.Text>
        <Table<AiField>
          size={TableSize.Small}
          rowKey={keyOf}
          data={data.fields}
          usePagination={false}
          columns={[
            {
              title: t('Field'),
              key: 'field',
              width: 220,
              render: (_, f) => (
                <Flex vertical>
                  <Typography.Text>{f.label || f.name}</Typography.Text>
                  <Typography.Text type="secondary">
                    {f.kind === 'metric' ? t('Metric') : t('Column')} · {f.name}
                  </Typography.Text>
                  {suggested.has(keyOf(f)) && (
                    <span>
                      <Tag color="processing">{t('Suggested by AI')}</Tag>
                    </span>
                  )}
                </Flex>
              ),
            },
            {
              title: t('Description for AI'),
              key: 'description',
              render: (_, f) => {
                const now = field(f);
                return (
                  <Flex vertical gap={theme.sizeUnit}>
                    {f.description && (
                      <Typography.Text type="secondary">
                        {f.description}
                      </Typography.Text>
                    )}
                    <Input
                      aria-label={t('AI description of %s', f.label || f.name)}
                      value={now.ai_description}
                      disabled={f.personal_data}
                      placeholder={
                        f.description
                          ? t('Optional: overrides the description above')
                          : t('What this field means')
                      }
                      onChange={e =>
                        change(f, { ai_description: e.target.value })
                      }
                    />
                  </Flex>
                );
              },
            },
            {
              title: t('Synonyms'),
              key: 'synonyms',
              width: 260,
              render: (_, f) => (
                <Select
                  ariaLabel={t('Synonyms for %s', f.label || f.name)}
                  mode="multiple"
                  allowNewOptions
                  disabled={f.personal_data}
                  value={field(f).synonyms}
                  options={field(f).synonyms.map(s => ({ value: s, label: s }))}
                  onChange={value => change(f, { synonyms: value as string[] })}
                  placeholder={t('Other words people use')}
                />
              ),
            },
            {
              title: t('Hide from AI'),
              key: 'hidden',
              width: 120,
              render: (_, f) =>
                f.personal_data ? (
                  <Tooltip
                    title={t(
                      'Personal data: always hidden from AI, whatever is set here.',
                    )}
                  >
                    <Tag>{t('Personal data')}</Tag>
                  </Tooltip>
                ) : (
                  <Checkbox
                    aria-label={t('Hide %s from AI', f.label || f.name)}
                    checked={field(f).hidden}
                    onChange={e => change(f, { hidden: e.target.checked })}
                  />
                ),
            },
          ]}
        />
      </Flex>

      <Flex vertical gap={theme.sizeUnit * 2}>
        <Typography.Text strong>{t('Verified answers')}</Typography.Text>
        <Typography.Text type="secondary">
          {t(
            'Common questions with the query that answers them. Agents follow these closely, so they raise accuracy.',
          )}
        </Typography.Text>
        {data.verified_answers.length === 0 && (
          <Typography.Text type="secondary">
            {t('No verified answers yet.')}
          </Typography.Text>
        )}
        {data.verified_answers.map(a => (
          <Flex
            key={a.uuid}
            justify="space-between"
            align="center"
            gap={theme.sizeUnit * 2}
          >
            <Flex vertical>
              <Typography.Text>{a.question}</Typography.Text>
              <Typography.Text type="secondary">
                {describeQuery(a.query, labels)}
                {a.note ? ` · ${a.note}` : ''}
              </Typography.Text>
            </Flex>
            <Button
              buttonStyle="link"
              onClick={() => removeAnswer(a.uuid)}
              aria-label={t('Remove "%s"', a.question)}
            >
              {t('Remove')}
            </Button>
          </Flex>
        ))}
        <Flex gap={theme.sizeUnit * 2} wrap="wrap" align="center">
          <Input
            aria-label={t('Question')}
            placeholder={t('Question, as people ask it')}
            value={question}
            onChange={e => setQuestion(e.target.value)}
            style={{ flex: '2 1 260px' }}
          />
          <div style={{ flex: '1 1 180px' }}>
            <Select
              ariaLabel={t('Metrics')}
              mode="multiple"
              placeholder={t('Metrics')}
              value={metrics}
              options={visible('metric')}
              onChange={value => setMetrics(value as string[])}
            />
          </div>
          <div style={{ flex: '1 1 180px' }}>
            <Select
              ariaLabel={t('Group by')}
              mode="multiple"
              placeholder={t('Group by')}
              value={groupBy}
              options={visible('column')}
              onChange={value => setGroupBy(value as string[])}
            />
          </div>
          <InputNumber
            aria-label={t('Rows')}
            placeholder={t('Rows')}
            min={1}
            max={10000}
            value={rowLimit}
            onChange={value => setRowLimit(value as number | null)}
          />
          <Input
            aria-label={t('Note')}
            placeholder={t('Note (optional)')}
            value={note}
            onChange={e => setNote(e.target.value)}
            style={{ flex: '1 1 160px' }}
          />
          <Button
            buttonStyle="secondary"
            disabled={question.trim().length < 3 || metrics.length === 0}
            onClick={addAnswer}
          >
            {t('Add verified answer')}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
}
