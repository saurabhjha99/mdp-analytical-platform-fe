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
  Select,
  Table,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import { loadDatasetOptions } from 'src/features/prepareData';
import {
  CalendarSettings,
  HierarchyEditor,
  CalculatedTablesEditor,
  CalculationGroupsEditor,
  groupProblem,
  tableProblem,
  MeasureEditor,
  ObjectSecurityEditor,
  PerspectivesEditor,
  SortByEditor,
  checkModel,
  checkProblem,
  ColumnRef,
  loadModelDataset,
  loadTable,
  ModelDiagram,
  ModelPreview,
  ModelTable,
  previewModel,
  Relationship,
  RelationshipCheck,
  RelationshipEditor,
  saveModel,
  SemanticModel,
  suggestRelationships,
  Suggestion,
  TableInfo,
} from 'src/features/semanticModel';
import { ensureAppRoot } from 'src/utils/navigationUtils';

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

const RelationshipItem = styled.button<{ selected: boolean }>`
  ${({ theme, selected }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
    width: 100%;
    text-align: left;
    padding: ${theme.sizeUnit * 2}px;
    border: 1px solid
      ${selected ? theme.colorPrimary : theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    background: ${selected ? theme.colorPrimaryBg : theme.colorBgContainer};
    cursor: pointer;
    font-size: ${theme.fontSizeSM}px;
  `}
`;

let nextId = 0;
const newId = () => {
  nextId += 1;
  return `r${Date.now().toString(36)}${nextId}`;
};

/** Where a newly added table goes: the next free spot in a grid. */
const slot = (index: number) => ({
  x: 40 + (index % 3) * 330,
  y: 40 + Math.floor(index / 3) * 320,
});

const sameRelationship = (a: Suggestion, b: Suggestion) =>
  a.from_dataset_id === b.from_dataset_id &&
  a.to_dataset_id === b.to_dataset_id &&
  a.from_column === b.from_column &&
  a.to_column === b.to_column;

export default function SemanticModelPage() {
  const history = useHistory();
  const location = useLocation();
  const { addSuccessToast, addDangerToast } = useToasts();
  const params = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );

  const [datasetId, setDatasetId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [model, setModel] = useState<SemanticModel | null>(null);
  const [infos, setInfos] = useState<Record<number, TableInfo>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, RelationshipCheck>>({});
  const [checking, setChecking] = useState(false);
  const [preview, setPreview] = useState<ModelPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showSql, setShowSql] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Remounts the table picker so it is empty again after each add.
  const [pickerKey, setPickerKey] = useState(0);

  const ensureInfo = useCallback(async (id: number) => {
    const info = await loadTable(id);
    setInfos(current => ({ ...current, [id]: info }));
    return info;
  }, []);

  // Open a saved model (?dataset=) or start from a fact table (?fact=).
  useEffect(() => {
    const opened = Number(params.get('dataset'));
    const fact = Number(params.get('fact'));
    if (opened) {
      loadModelDataset(opened)
        .then(async dataset => {
          if (!dataset.model) {
            setPreviewError(
              t('%s is not a semantic model.', dataset.table_name),
            );
            return;
          }
          setDatasetId(dataset.id);
          setName(dataset.table_name);
          setModel(dataset.model);
          await Promise.all(
            dataset.model.tables.map(t2 => ensureInfo(t2.dataset_id)),
          );
        })
        .catch(err => setPreviewError(err.message));
    } else if (fact) {
      ensureInfo(fact)
        .then(info => {
          setModel({
            tables: [{ dataset_id: fact, ...slot(0) }],
            fact_dataset_id: fact,
            relationships: [],
          });
          setName(`${info.table_name}_model`);
        })
        .catch(err => setPreviewError(err.message));
    }
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The fields and metrics of the last model that previewed, so the editors
  // keep their choices while an edit in progress (e.g. a calculated table
  // without fields yet) makes the preview fail.
  const [lastPreview, setLastPreview] = useState<ModelPreview | null>(null);
  const known = preview ?? lastPreview;

  // Preview the joined rows whenever the model changes.
  useEffect(() => {
    if (!model) return undefined;
    let live = true;
    setLoading(true);
    previewModel(model, 50)
      .then(result => {
        if (!live) return;
        setPreview(result);
        setLastPreview(result);
        setPreviewError(null);
      })
      .catch(err => {
        if (!live) return;
        setPreview(null);
        setPreviewError(err.message);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [model]);

  const update = (changes: Partial<SemanticModel>) =>
    setModel(current => (current ? { ...current, ...changes } : current));

  const setRelationships = (relationships: Relationship[]) => {
    update({ relationships });
    setChecks({});
  };

  /** Add auto-detected relationships that aren't on the model yet. */
  const detect = async (current: SemanticModel, quiet = false) => {
    if (current.tables.length < 2) return current;
    try {
      const found = await suggestRelationships(
        current.tables.map(table => table.dataset_id),
        current.fact_dataset_id,
      );
      const fresh = found.filter(
        s => !current.relationships.some(r => sameRelationship(r, s)),
      );
      if (fresh.length) {
        const next = {
          ...current,
          relationships: [
            ...current.relationships,
            ...fresh.map(s => ({
              ...s,
              id: newId(),
              cardinality: 'many_to_one' as const,
              active: true,
              assume_integrity: false,
            })),
          ],
        };
        setModel(next);
        setChecks({});
        addSuccessToast(t('Detected %s relationships', fresh.length));
        return next;
      }
      if (!quiet) addSuccessToast(t('No new relationships found'));
    } catch (err) {
      addDangerToast((err as Error).message);
    }
    return current;
  };

  const addTable = async (id: number) => {
    if (model?.tables.some(table => table.dataset_id === id)) return;
    try {
      const info = await ensureInfo(id);
      if (!model) {
        setModel({
          tables: [{ dataset_id: id, ...slot(0) }],
          fact_dataset_id: id,
          relationships: [],
        });
        setName(current => current || `${info.table_name}_model`);
        return;
      }
      const next = {
        ...model,
        tables: [
          ...model.tables,
          { dataset_id: id, ...slot(model.tables.length) },
        ],
      };
      setModel(next);
      await detect(next, true);
    } catch (err) {
      addDangerToast((err as Error).message);
    }
  };

  const connect = (from: ColumnRef, to: ColumnRef) => {
    if (!model) return;
    // The fact table is always the many side.
    const [many, one] =
      to.datasetId === model.fact_dataset_id ? [to, from] : [from, to];
    const relationship: Relationship = {
      id: newId(),
      from_dataset_id: many.datasetId,
      from_column: many.column,
      to_dataset_id: one.datasetId,
      to_column: one.column,
      cardinality: 'many_to_one',
      active: true,
      assume_integrity: false,
    };
    setRelationships([...model.relationships, relationship]);
    setSelected(relationship.id);
  };

  const removeTable = (id: number) => {
    if (!model) return;
    update({
      tables: model.tables.filter(table => table.dataset_id !== id),
      relationships: model.relationships.filter(
        r => r.from_dataset_id !== id && r.to_dataset_id !== id,
      ),
      calendar: model.calendar?.dataset_id === id ? null : model.calendar,
    });
    setChecks({});
  };

  const runCheck = async () => {
    if (!model) return;
    setChecking(true);
    try {
      const results = await checkModel(model);
      setChecks(Object.fromEntries(results.map(result => [result.id, result])));
      const problems = results.filter(result => checkProblem(result));
      if (problems.length) {
        addDangerToast(t('%s relationships need attention', problems.length));
      } else {
        addSuccessToast(t('All relationships look right'));
      }
    } catch (err) {
      addDangerToast((err as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const nameProblem = !name
    ? t('Name the model.')
    : !NAME_PATTERN.test(name)
      ? t('Use letters, numbers and underscores, starting with a letter.')
      : null;

  const save = async () => {
    if (!model || nameProblem) return;
    const groupIssue = (model.calculation_groups ?? [])
      .map(groupProblem)
      .find(Boolean);
    if (groupIssue) {
      setSaveError(groupIssue);
      return;
    }
    const unfinished = (model.calculated_tables ?? []).find(tableProblem);
    if (unfinished) {
      setSaveError(
        t(
          'Finish or remove the calculated table %s: %s',
          unfinished.name,
          tableProblem(unfinished),
        ),
      );
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      // A perspective without fields isn't finished: leave it out.
      const toSave = {
        ...model,
        perspectives: (model.perspectives ?? []).filter(p => p.fields.length),
      };
      const saved = await saveModel(toSave, name, datasetId ?? undefined);
      setDatasetId(saved.id);
      history.replace(`/dataset/model/?dataset=${saved.id}`);
      addSuccessToast(t('Saved %s', saved.table_name));
      // Calculated tables keep the datasets they were saved as (md05).
      const ids = Object.fromEntries(
        (saved.calculated_tables ?? []).map(table => [
          table.id,
          table.dataset_id,
        ]),
      );
      setModel(current =>
        current
          ? {
              ...current,
              calculated_tables: (current.calculated_tables ?? []).map(
                table => ({
                  ...table,
                  dataset_id: ids[table.id] ?? table.dataset_id ?? null,
                }),
              ),
            }
          : current,
      );
      if (saved.calculated_table_problems?.length) {
        addDangerToast(
          t(
            'Some calculated tables were not saved: %s',
            saved.calculated_table_problems.join('; '),
          ),
        );
      }
      if (saved.detached_tables?.length) {
        addSuccessToast(
          t(
            'No longer in the model (their datasets are kept): %s',
            saved.detached_tables.join(', '),
          ),
        );
      }
      if (saved.skipped_metrics.length) {
        addDangerToast(
          t(
            'Not carried over (sums or averages of a joined table would repeat per row): %s',
            saved.skipped_metrics.join(', '),
          ),
        );
      }
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const tableName = (id: number) => infos[id]?.table_name ?? String(id);
  const selectedRelationship =
    model?.relationships.find(r => r.id === selected) ?? null;

  const tableColumns = (preview?.columns ?? []).map(column => ({
    key: column.name,
    dataIndex: column.name,
    title: column.label,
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
                {t('Semantic model')}
              </Typography.Title>
              <Typography.Text type="secondary">
                {t(
                  'Relate tables once; every chart can use fields from all of them.',
                )}
              </Typography.Text>
            </Flex>
            <Flex vertical gap="small" flex="1 1 240px">
              <Typography.Text strong>{t('Add table')}</Typography.Text>
              <AsyncSelect
                key={pickerKey}
                ariaLabel={t('Add table')}
                options={loadDatasetOptions}
                value={null}
                placeholder={t('Choose a dataset')}
                onChange={value => {
                  const id = Number(
                    (value as { value?: number })?.value ?? value,
                  );
                  if (id) {
                    addTable(id);
                    setPickerKey(current => current + 1);
                  }
                }}
              />
            </Flex>
            <Button
              buttonStyle="secondary"
              icon={<Icons.ThunderboltOutlined iconSize="m" />}
              disabled={!model || model.tables.length < 2}
              onClick={() => model && detect(model)}
              data-test="autodetect"
            >
              {t('Auto-detect')}
            </Button>
            <Button
              buttonStyle="secondary"
              icon={<Icons.CheckCircleOutlined iconSize="m" />}
              disabled={!model?.relationships.length}
              loading={checking}
              onClick={runCheck}
              data-test="check-model"
            >
              {t('Check relationships')}
            </Button>
            <Flex vertical gap="small" flex="1 1 200px">
              <Typography.Text strong>{t('Save as')}</Typography.Text>
              <Input
                aria-label={t('Model name')}
                value={name}
                onChange={event => setName(event.target.value)}
                status={name && nameProblem ? 'error' : undefined}
              />
            </Flex>
            <Button
              buttonStyle="primary"
              onClick={save}
              loading={saving}
              disabled={!model || Boolean(nameProblem) || Boolean(previewError)}
              data-test="save-model"
            >
              {datasetId ? t('Save changes') : t('Save model')}
            </Button>
            {datasetId && (
              <Button
                buttonStyle="secondary"
                href={ensureAppRoot(
                  `/explore/?datasource_type=table&datasource_id=${datasetId}`,
                )}
              >
                {t('Explore')}
              </Button>
            )}
          </Flex>
          {saveError && (
            <Alert type="error" message={saveError} style={{ marginTop: 12 }} />
          )}
        </Panel>

        {!model && (
          <Panel>
            <Typography.Text type="secondary">
              {previewError ??
                t(
                  'Add the fact table first (for example trades), then the tables that describe it.',
                )}
            </Typography.Text>
          </Panel>
        )}

        {model && (
          <Flex gap="middle" align="start">
            <Panel
              style={{ flex: 1, padding: 0, overflow: 'auto', maxHeight: 640 }}
            >
              <ModelDiagram
                tables={model.tables}
                infos={infos}
                factId={model.fact_dataset_id}
                dateTableId={
                  model.calendar &&
                  model.calendar.dataset_id !== model.fact_dataset_id
                    ? model.calendar.dataset_id
                    : null
                }
                relationships={model.relationships}
                checks={checks}
                selected={selected}
                onMove={(id, x, y) =>
                  setModel(current =>
                    current
                      ? {
                          ...current,
                          tables: current.tables.map((table: ModelTable) =>
                            table.dataset_id === id
                              ? { ...table, x, y }
                              : table,
                          ),
                        }
                      : current,
                  )
                }
                onConnect={connect}
                onSelect={setSelected}
                onSetFact={id => {
                  update({ fact_dataset_id: id });
                  setChecks({});
                }}
                onRemove={removeTable}
              />
            </Panel>
            <Panel style={{ flex: '0 0 340px' }}>
              <Flex vertical gap="middle">
                <Flex vertical gap={4}>
                  <Typography.Text strong>{t('Fact table')}</Typography.Text>
                  <Select
                    ariaLabel={t('Fact table')}
                    value={model.fact_dataset_id}
                    options={model.tables.map(table => ({
                      value: table.dataset_id,
                      label: tableName(table.dataset_id),
                    }))}
                    onChange={value => {
                      update({ fact_dataset_id: Number(value) });
                      setChecks({});
                    }}
                  />
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {t('The model has one row per fact row.')}
                  </Typography.Text>
                </Flex>
                <CalendarSettings
                  model={model}
                  infos={infos}
                  check={checks.calendar}
                  onChange={calendar => {
                    update({ calendar });
                    setChecks({});
                  }}
                />
                <MeasureEditor
                  model={model}
                  fields={known?.columns ?? []}
                  metrics={known?.metrics ?? []}
                  error={preview?.measure_error}
                  onChange={measures => update({ measures })}
                />
                <HierarchyEditor
                  model={model}
                  fields={known?.columns ?? []}
                  onChange={hierarchies => update({ hierarchies })}
                />
                <SortByEditor
                  model={model}
                  fields={known?.columns ?? []}
                  onChange={sortBy => update({ sort_by: sortBy })}
                />
                <ObjectSecurityEditor
                  model={model}
                  fields={known?.columns ?? []}
                  onChange={rules => update({ object_security: rules })}
                />
                <PerspectivesEditor
                  model={model}
                  fields={known?.columns ?? []}
                  onChange={perspectives => update({ perspectives })}
                />
                <CalculationGroupsEditor
                  model={model}
                  fields={known?.columns ?? []}
                  datasetId={datasetId}
                  onChange={groups => update({ calculation_groups: groups })}
                />
                <CalculatedTablesEditor
                  model={model}
                  fields={known?.columns ?? []}
                  datasetId={datasetId}
                  onChange={tables => update({ calculated_tables: tables })}
                />
                <Flex vertical gap="small" data-test="relationship-list">
                  <Typography.Text strong>
                    {t('Relationships (%s)', model.relationships.length)}
                  </Typography.Text>
                  {!model.relationships.length && (
                    <Typography.Text type="secondary">
                      {t('Drag a column onto a column of another table.')}
                    </Typography.Text>
                  )}
                  {model.relationships.map(rel => {
                    const problem = checkProblem(checks[rel.id]);
                    return (
                      <RelationshipItem
                        key={rel.id}
                        type="button"
                        selected={rel.id === selected}
                        onClick={() => setSelected(rel.id)}
                      >
                        {checks[rel.id] &&
                          (problem ? (
                            <Icons.WarningOutlined iconSize="m" />
                          ) : (
                            <Icons.CheckCircleOutlined iconSize="m" />
                          ))}
                        <span style={{ flex: 1 }}>
                          {tableName(rel.from_dataset_id)}.{rel.from_column}
                          {' → '}
                          {tableName(rel.to_dataset_id)}.{rel.to_column}
                        </span>
                        {!rel.active && <Tag>{t('inactive')}</Tag>}
                      </RelationshipItem>
                    );
                  })}
                </Flex>
                {selectedRelationship && (
                  <RelationshipEditor
                    key={selectedRelationship.id}
                    relationship={selectedRelationship}
                    infos={infos}
                    check={checks[selectedRelationship.id]}
                    onChange={changed =>
                      setRelationships(
                        model.relationships.map(r =>
                          r.id === changed.id ? changed : r,
                        ),
                      )
                    }
                    onDelete={() => {
                      setRelationships(
                        model.relationships.filter(
                          r => r.id !== selectedRelationship.id,
                        ),
                      );
                      setSelected(null);
                    }}
                  />
                )}
              </Flex>
            </Panel>
          </Flex>
        )}

        {model && (
          <Panel>
            <Flex vertical gap="small">
              <Flex justify="space-between" align="center">
                <Typography.Text strong>{t('Model data')}</Typography.Text>
                <Flex gap="small" align="center">
                  {preview && (
                    <Typography.Text type="secondary">
                      {t(
                        '%s fields from %s tables · %s rows shown',
                        preview.columns.length,
                        model.tables.length,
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
              {previewError && <Alert type="warning" message={previewError} />}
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
                    scroll={{ x: 'max-content', y: 360 }}
                    loading={loading}
                  />
                )
              )}
            </Flex>
          </Panel>
        )}
      </Flex>
    </Page>
  );
}
