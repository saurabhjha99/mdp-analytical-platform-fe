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
import { useHistory, useLocation } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  AsyncSelect,
  Button,
  Flex,
  Input,
  Loading,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import {
  AppliedSteps,
  EnterDataModal,
  loadDataset,
  loadDatasetOptions,
  PreviewResult,
  previewRecipe,
  saveRecipe,
  Step,
  StepModal,
  starterStep,
  StepType,
  PreviewColumn,
} from 'src/features/prepareData';

const PREVIEW_ROWS = 100;
const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

const Page = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 4}px;
    background: ${theme.colorBgLayout};
    min-height: 100%;
  `}
`;

const Panel = styled.div`
  ${({ theme }) => css`
    background: ${theme.colorBgContainer};
    border-radius: ${theme.borderRadiusLG}px;
    border: 1px solid ${theme.colorBorderSecondary};
    padding: ${theme.sizeUnit * 4}px;
    min-width: 0;
  `}
`;

const TYPE_LABELS: Record<PreviewColumn['type'], string> = {
  STRING: 'ABC',
  INTEGER: '123',
  FLOAT: '1.2',
  BOOLEAN: 'T/F',
  DATE: t('date'),
  TIMESTAMP: t('time'),
};

interface Editing {
  index: number; // where the step goes (or is) in the list
  isNew: boolean;
  step: Step;
  columns: PreviewColumn[] | null;
}

/** "Step 3 (Group by): ..." → 3 */
const failingStep = (message: string) => {
  const match = /^Step (\d+) /.exec(message);
  return match ? Number(match[1]) : null;
};

export default function PrepareData() {
  const history = useHistory();
  const location = useLocation();
  const { addSuccessToast } = useToasts();
  const params = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );

  const [sourceId, setSourceId] = useState<number | null>(null);
  const [sourceLabel, setSourceLabel] = useState('');
  const [datasetId, setDatasetId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [steps, setSteps] = useState<Step[]>([]);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showSql, setShowSql] = useState(false);
  const [enteringData, setEnteringData] = useState(false);
  const [datasetNames, setDatasetNames] = useState<Record<number, string>>({});

  // Names for the datasets merge and append steps read, for their summaries.
  useEffect(() => {
    const ids = steps.flatMap(step =>
      step.type === 'merge'
        ? [step.dataset_id]
        : step.type === 'append'
          ? step.dataset_ids
          : [],
    );
    ids
      .filter(id => id && !(id in datasetNames))
      .forEach(id =>
        loadDataset(id)
          .then(dataset =>
            setDatasetNames(names => ({ ...names, [id]: dataset.table_name })),
          )
          .catch(() => undefined),
      );
  }, [steps, datasetNames]);

  const chooseSource = useCallback(async (id: number) => {
    const source = await loadDataset(id);
    setSourceId(id);
    setSourceLabel(source.table_name);
    setName(current => current || `${source.table_name}_prepared`);
  }, []);

  // Open a prepared dataset (?dataset=) or start from a source (?source=).
  useEffect(() => {
    const opened = Number(params.get('dataset'));
    const source = Number(params.get('source'));
    if (opened) {
      loadDataset(opened)
        .then(async dataset => {
          if (!dataset.recipe) {
            setError(
              t('%s was not made with Prepare data.', dataset.table_name),
            );
            return;
          }
          setDatasetId(dataset.id);
          setName(dataset.table_name);
          setSteps(dataset.recipe.steps);
          setSelected(dataset.recipe.steps.length);
          await chooseSource(dataset.recipe.dataset_id);
        })
        .catch(err => setError(err.message));
    } else if (source) {
      chooseSource(source).catch(err => setError(err.message));
    }
    // Only on first load: later changes to the URL come from this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sourceId) return undefined;
    let live = true;
    setLoading(true);
    previewRecipe({ dataset_id: sourceId, steps }, selected, PREVIEW_ROWS)
      .then(result => {
        if (!live) return;
        setPreview(result);
        setError(null);
      })
      .catch(err => {
        if (!live) return;
        setPreview(null);
        setError(err.message);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [sourceId, steps, selected]);

  const columnsBefore = async (index: number) =>
    sourceId
      ? (await previewRecipe({ dataset_id: sourceId, steps }, index, 1)).columns
      : [];

  const openEditor = (
    index: number,
    isNew: boolean,
    make: (columns: PreviewColumn[]) => Step,
  ) => {
    setEditing({ index, isNew, step: make([]), columns: null });
    columnsBefore(index)
      .then(columns =>
        setEditing(current =>
          current && current.index === index
            ? {
                ...current,
                columns,
                step: isNew ? make(columns) : current.step,
              }
            : current,
        ),
      )
      .catch(err => {
        setEditing(null);
        setError(err.message);
      });
  };

  // New steps go right after the selected one, as in Power Query.
  const addStep = (type: StepType) =>
    openEditor(selected, true, columns => starterStep(type, columns));

  const editStep = (index: number) =>
    openEditor(index, false, () => steps[index]);

  const saveStep = (step: Step) => {
    if (!editing) return;
    const next = [...steps];
    if (editing.isNew) {
      next.splice(editing.index, 0, step);
      setSelected(editing.index + 1);
    } else {
      next[editing.index] = step;
    }
    setSteps(next);
    setEditing(null);
  };

  const toggleStep = (index: number) =>
    setSteps(
      steps.map((s, i) =>
        i === index ? { ...s, enabled: s.enabled === false } : s,
      ),
    );

  const moveStep = (index: number, by: -1 | 1) => {
    const next = [...steps];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setSteps(next);
    if (selected === index + 1) setSelected(index + 1 + by);
  };

  const deleteStep = (index: number) => {
    setSteps(steps.filter((_, i) => i !== index));
    if (selected > index) setSelected(selected - 1);
  };

  const nameProblem = !name
    ? t('Name the dataset.')
    : !NAME_PATTERN.test(name)
      ? t('Use letters, numbers and underscores, starting with a letter.')
      : null;

  const save = async () => {
    if (!sourceId || nameProblem) return;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await saveRecipe(
        { dataset_id: sourceId, steps },
        name,
        datasetId ?? undefined,
      );
      setDatasetId(saved.id);
      history.replace(`/dataset/prepare/?dataset=${saved.id}`);
      addSuccessToast(t('Saved %s', saved.table_name));
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const tableColumns = (preview?.columns ?? []).map(column => ({
    key: column.name,
    dataIndex: column.name,
    title: (
      <Flex gap={4} align="center">
        <Tag>{TYPE_LABELS[column.type] ?? column.type}</Tag>
        <span>{column.name}</span>
      </Flex>
    ),
    render: (value: unknown) =>
      value === null || value === undefined ? (
        <Typography.Text type="secondary" italic>
          {t('null')}
        </Typography.Text>
      ) : (
        String(value)
      ),
  }));

  return (
    <Page>
      <Flex vertical gap="middle">
        <Panel>
          <Flex gap="large" align="end" wrap="wrap">
            <Flex vertical gap="small" flex="0 0 auto">
              <Typography.Title level={4} style={{ margin: 0 }}>
                {t('Prepare data')}
              </Typography.Title>
              <Typography.Text type="secondary">
                {t('Shape a dataset step by step, without SQL.')}
              </Typography.Text>
            </Flex>
            <Flex vertical gap="small" flex="1 1 260px">
              <Typography.Text strong>{t('Source dataset')}</Typography.Text>
              <AsyncSelect
                ariaLabel={t('Source dataset')}
                options={loadDatasetOptions}
                value={
                  sourceId ? { value: sourceId, label: sourceLabel } : undefined
                }
                labelInValue
                disabled={Boolean(datasetId)}
                onChange={value => {
                  const id = Number((value as { value?: number })?.value);
                  if (id) {
                    setSteps([]);
                    setSelected(0);
                    chooseSource(id).catch(err => setError(err.message));
                    history.replace(`/dataset/prepare/?source=${id}`);
                  }
                }}
              />
            </Flex>
            {!datasetId && (
              <Button
                buttonStyle="secondary"
                icon={<Icons.TableOutlined iconSize="m" />}
                onClick={() => setEnteringData(true)}
              >
                {t('Enter data')}
              </Button>
            )}
            <Flex vertical gap="small" flex="1 1 220px">
              <Typography.Text strong>{t('Save as')}</Typography.Text>
              <Input
                aria-label={t('Dataset name')}
                value={name}
                onChange={event => setName(event.target.value)}
                status={name && nameProblem ? 'error' : undefined}
              />
            </Flex>
            <Button
              buttonStyle="primary"
              onClick={save}
              loading={saving}
              disabled={!sourceId || Boolean(nameProblem) || Boolean(error)}
              data-test="save-prepared"
            >
              {datasetId ? t('Save changes') : t('Save dataset')}
            </Button>
            {datasetId && (
              <Button
                buttonStyle="secondary"
                href={`/explore/?datasource_type=table&datasource_id=${datasetId}`}
              >
                {t('Explore')}
              </Button>
            )}
          </Flex>
          {saveError && (
            <Alert type="error" message={saveError} style={{ marginTop: 12 }} />
          )}
        </Panel>

        {!sourceId && !error && (
          <Panel>
            <Typography.Text type="secondary">
              {t('Choose a source dataset to start.')}
            </Typography.Text>
          </Panel>
        )}

        {sourceId && (
          <Flex gap="middle" align="start">
            <Panel style={{ flex: 1 }}>
              <Flex vertical gap="small">
                <Flex justify="space-between" align="center">
                  <Typography.Text strong>
                    {selected === 0
                      ? t('Source data')
                      : t('Data after step %s', selected)}
                  </Typography.Text>
                  <Flex gap="small" align="center">
                    {preview && (
                      <Typography.Text type="secondary">
                        {t(
                          '%s columns · %s rows shown',
                          preview.columns.length,
                          preview.data.length,
                        )}
                      </Typography.Text>
                    )}
                    <Button
                      buttonStyle="link"
                      onClick={() => setShowSql(!showSql)}
                      disabled={!preview}
                    >
                      {showSql ? t('Hide SQL') : t('View SQL')}
                    </Button>
                  </Flex>
                </Flex>
                {error && <Alert type="error" message={error} />}
                {showSql && preview && (
                  <Typography.Paragraph code copyable>
                    {preview.sql}
                  </Typography.Paragraph>
                )}
                {loading && !preview ? (
                  <Loading position="inline-centered" />
                ) : (
                  preview && (
                    <Table
                      data={preview.data.map((row, index) => ({
                        ...row,
                        __key: index,
                      }))}
                      rowKey="__key"
                      columns={tableColumns}
                      size={TableSize.Small}
                      usePagination={false}
                      scroll={{ x: 'max-content', y: 520 }}
                      loading={loading}
                      locale={{ emptyText: t('No rows') }}
                    />
                  )
                )}
              </Flex>
            </Panel>
            <Panel style={{ flex: '0 0 380px' }}>
              <AppliedSteps
                sourceLabel={sourceLabel}
                steps={steps}
                datasetNames={datasetNames}
                selected={selected}
                failing={error ? failingStep(error) : null}
                onSelect={setSelected}
                onAdd={addStep}
                onEdit={editStep}
                onToggle={toggleStep}
                onMove={moveStep}
                onDelete={deleteStep}
              />
            </Panel>
          </Flex>
        )}
      </Flex>
      <EnterDataModal
        show={enteringData}
        onHide={() => setEnteringData(false)}
        onCreated={(id, tableName) => {
          setEnteringData(false);
          setSteps([]);
          setSelected(0);
          setName(`${tableName}_prepared`);
          chooseSource(id).catch(err => setError(err.message));
          history.replace(`/dataset/prepare/?source=${id}`);
          addSuccessToast(t('Created %s', tableName));
        }}
      />
      <StepModal
        key={
          editing
            ? `${editing.index}-${editing.isNew}-${editing.columns !== null}`
            : 'closed'
        }
        step={editing?.step ?? null}
        isNew={Boolean(editing?.isNew)}
        columns={editing?.columns ?? null}
        onHide={() => setEditing(null)}
        onSave={saveStep}
      />
    </Page>
  );
}
