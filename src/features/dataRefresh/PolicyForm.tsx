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
import { useEffect, useMemo, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import {
  AsyncSelect,
  Form,
  FormItem,
  Input,
  InputNumber,
  Modal,
  Select,
  Switch,
  Typography,
} from '@superset-ui/core/components';
import { searchDatasets } from 'src/features/personalData/api';
import {
  DatasetColumns,
  loadDatasetColumns,
  PolicyBody,
  RefreshOverview,
  RefreshPolicy,
  RefreshSettings,
} from './api';

const INHERIT = 'inherit';
// Date columns are listed first; the Select would sort them alphabetically.
const keepOrder = () => 0;

// Browsers list some zones under names IANA has since replaced.
const CURRENT_ZONE_NAMES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Europe/Kiev': 'Europe/Kyiv',
};

/** The time zones to choose from, with the ones given always included. */
export const timeZones = (
  ...extra: (string | null | undefined)[]
): string[] => {
  const intl = Intl as unknown as {
    supportedValuesOf?: (key: string) => string[];
  };
  const zones = (intl.supportedValuesOf?.('timeZone') ?? []).map(
    zone => CURRENT_ZONE_NAMES[zone] ?? zone,
  );
  return [
    ...new Set([...zones, 'UTC', ...extra.filter((z): z is string => !!z)]),
  ].sort();
};

/** What a policy inherits: its connection's defaults, then the built-in ones. */
export function inheritedSettings(
  overview: RefreshOverview,
  databaseId: number | undefined,
  scope: 'dataset' | 'database',
): Required<RefreshSettings> {
  const connection =
    scope === 'dataset'
      ? overview.defaults.find(d => d.database.id === databaseId)
      : undefined;
  return {
    ...overview.built_in,
    ...connection?.settings,
  } as Required<RefreshSettings>;
}

interface Props {
  overview: RefreshOverview;
  scope: 'dataset' | 'database';
  /** The policy to edit; a new one when left out. */
  policy?: RefreshPolicy;
  saving: boolean;
  onSave: (body: PolicyBody) => void;
  onCancel: () => void;
}

type Draft = PolicyBody & {
  destination_options: Record<string, string | number>;
};

const draftOf = (policy?: RefreshPolicy): Draft => ({
  enabled: policy?.enabled ?? true,
  schedule: policy?.settings.schedule ?? null,
  timezone: policy?.settings.timezone ?? null,
  keep_days: policy?.settings.keep_days ?? null,
  refresh_days: policy?.settings.refresh_days ?? null,
  complete_days_only: policy?.settings.complete_days_only ?? null,
  destination: policy?.settings.destination ?? null,
  destination_options: { ...policy?.settings.destination_options },
  date_column: policy?.date_column ?? null,
  detect_changes_column: policy?.detect_changes_column ?? null,
});

export default function PolicyForm({
  overview,
  scope,
  policy,
  saving,
  onSave,
  onCancel,
}: Props) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(policy));
  const [datasetId, setDatasetId] = useState<number | undefined>(
    policy?.dataset?.id,
  );
  const [databaseId, setDatabaseId] = useState<number | undefined>(
    policy?.database.id,
  );
  const [columns, setColumns] = useState<DatasetColumns | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (scope !== 'dataset' || !datasetId) return;
    loadDatasetColumns(datasetId)
      .then(result => {
        setColumns(result);
        setDatabaseId(result.database.id);
        setDraft(current =>
          current.date_column
            ? current
            : {
                ...current,
                date_column:
                  result.columns.find(column => column.is_dttm)?.name ?? null,
              },
        );
      })
      .catch(e => setError((e as Error).message));
  }, [scope, datasetId]);

  const inherited = inheritedSettings(overview, databaseId, scope);
  const destinationName = draft.destination || inherited.destination;
  const destination = overview.destinations.find(
    d => d.name === destinationName,
  );
  const inheritedOptions: Record<string, string | number> = {
    ...inherited.destination_options,
    ...(scope === 'dataset' && columns
      ? { table: columns.suggested_table }
      : {}),
  };

  const columnOptions = useMemo(
    () =>
      (columns?.columns ?? [])
        .slice()
        .sort((a, b) => Number(b.is_dttm) - Number(a.is_dttm))
        .map(column => ({
          value: column.name,
          label: column.is_dttm ? `${column.name} · ${t('date')}` : column.name,
        })),
    [columns],
  );
  const writable = overview.databases
    .filter(d => d.allow_dml)
    .map(d => ({ value: d.id, label: d.name }));

  const set = (changes: Partial<Draft>) =>
    setDraft(current => ({ ...current, ...changes }));
  const setOption = (name: string, value: string | number | undefined) =>
    setDraft(current => {
      const options = { ...current.destination_options };
      if (value === undefined || value === '') delete options[name];
      else options[name] = value;
      return { ...current, destination_options: options };
    });

  const ready =
    scope === 'dataset'
      ? Boolean(datasetId && draft.date_column)
      : Boolean(databaseId);

  const submit = () => {
    const body: PolicyBody = {
      ...draft,
      destination_options: Object.keys(draft.destination_options).length
        ? draft.destination_options
        : null,
    };
    if (scope === 'database') {
      delete body.date_column;
      delete body.detect_changes_column;
    }
    if (!policy) {
      if (scope === 'dataset') body.dataset_id = datasetId;
      else body.database_id = databaseId;
    }
    onSave(body);
  };

  const placeholder = (value: unknown) =>
    value === undefined || value === null || value === ''
      ? undefined
      : t('Inherited: %s', String(value));

  const title =
    scope === 'dataset'
      ? policy
        ? t('Refresh of %s', policy.dataset?.name ?? '')
        : t('Refresh a dataset')
      : policy
        ? t('Defaults for %s', policy.database.name)
        : t('Defaults for a connection');

  return (
    <Modal
      show
      title={title}
      onHide={onCancel}
      onHandledPrimaryAction={submit}
      primaryButtonName={t('Save')}
      primaryButtonLoading={saving}
      disablePrimaryButton={!ready}
      width="640px"
    >
      <Form layout="vertical">
        {scope === 'dataset' && !policy && (
          <FormItem label={t('Dataset')} required>
            <AsyncSelect
              ariaLabel={t('Dataset')}
              placeholder={t('Find a dataset')}
              options={searchDatasets}
              onChange={value =>
                setDatasetId(
                  Number(
                    typeof value === 'object' && value
                      ? (value as { value: number }).value
                      : value,
                  ),
                )
              }
            />
          </FormItem>
        )}
        {scope === 'database' && !policy && (
          <FormItem label={t('Connection')} required>
            <Select
              ariaLabel={t('Connection')}
              options={overview.databases
                .filter(
                  d => !overview.defaults.some(p => p.database.id === d.id),
                )
                .map(d => ({ value: d.id, label: d.name }))}
              value={databaseId}
              onChange={value => setDatabaseId(value as number)}
            />
          </FormItem>
        )}
        {scope === 'database' && (
          <Typography.Paragraph type="secondary">
            {t(
              'Every dataset on this connection uses these settings unless its own refresh sets them.',
            )}
          </Typography.Paragraph>
        )}
        {error && (
          <Typography.Paragraph type="danger">{error}</Typography.Paragraph>
        )}
        {scope === 'dataset' && (
          <>
            <FormItem
              label={t('Date column')}
              required
              help={t('Rows are split into days by this column.')}
            >
              <Select
                ariaLabel={t('Date column')}
                options={columnOptions}
                sortComparator={keepOrder}
                value={draft.date_column ?? undefined}
                onChange={value => set({ date_column: value as string })}
                disabled={!columns}
              />
            </FormItem>
            <FormItem
              label={t('Detect data changes')}
              help={t(
                'Optional. A last-updated column: days whose rows didn’t change are skipped.',
              )}
            >
              <Select
                ariaLabel={t('Detect data changes')}
                options={columnOptions}
                sortComparator={keepOrder}
                value={draft.detect_changes_column ?? undefined}
                onChange={value =>
                  set({ detect_changes_column: (value as string) ?? null })
                }
                allowClear
                disabled={!columns}
              />
            </FormItem>
          </>
        )}
        <FormItem label={t('Refresh on schedule')}>
          <Switch
            aria-label={t('Refresh on schedule')}
            checked={draft.enabled}
            onChange={enabled => set({ enabled })}
          />
        </FormItem>
        <FormItem
          label={t('Days of history kept')}
          help={t('Older days are removed from the copy.')}
        >
          <InputNumber
            aria-label={t('Days of history kept')}
            min={1}
            value={draft.keep_days ?? undefined}
            placeholder={placeholder(inherited.keep_days)}
            onChange={value => set({ keep_days: (value as number) ?? null })}
            style={{ width: '100%' }}
          />
        </FormItem>
        <FormItem
          label={t('Days reloaded on each refresh')}
          help={t('The first refresh loads the whole history.')}
        >
          <InputNumber
            aria-label={t('Days reloaded on each refresh')}
            min={1}
            value={draft.refresh_days ?? undefined}
            placeholder={placeholder(inherited.refresh_days)}
            onChange={value => set({ refresh_days: (value as number) ?? null })}
            style={{ width: '100%' }}
          />
        </FormItem>
        <FormItem label={t('Only complete days')}>
          <Select
            ariaLabel={t('Only complete days')}
            value={
              draft.complete_days_only === null ||
              draft.complete_days_only === undefined
                ? INHERIT
                : draft.complete_days_only
                  ? 'yes'
                  : 'no'
            }
            options={[
              {
                value: INHERIT,
                label: t(
                  'Inherited: %s',
                  inherited.complete_days_only ? t('yes') : t('no'),
                ),
              },
              { value: 'yes', label: t('Yes: leave today out until it ends') },
              { value: 'no', label: t('No: include today') },
            ]}
            onChange={value =>
              set({
                complete_days_only: value === INHERIT ? null : value === 'yes',
              })
            }
          />
        </FormItem>
        <FormItem
          label={t('Schedule')}
          help={t('Cron, e.g. 0 2 * * * for 02:00 every day.')}
        >
          <Input
            aria-label={t('Schedule')}
            value={draft.schedule ?? ''}
            placeholder={placeholder(inherited.schedule)}
            onChange={e => set({ schedule: e.target.value || null })}
          />
        </FormItem>
        <FormItem label={t('Time zone')}>
          <Select
            ariaLabel={t('Time zone')}
            showSearch
            allowClear
            value={draft.timezone ?? undefined}
            placeholder={placeholder(inherited.timezone)}
            options={timeZones(draft.timezone, inherited.timezone).map(
              zone => ({
                value: zone,
                label: zone,
              }),
            )}
            onChange={value => set({ timezone: (value as string) ?? null })}
          />
        </FormItem>
        <FormItem label={t('Keep the copy in')}>
          <Select
            ariaLabel={t('Keep the copy in')}
            allowClear
            value={draft.destination ?? undefined}
            placeholder={placeholder(
              overview.destinations.find(d => d.name === inherited.destination)
                ?.label,
            )}
            options={overview.destinations.map(d => ({
              value: d.name,
              label: d.label,
            }))}
            onChange={value => set({ destination: (value as string) ?? null })}
          />
        </FormItem>
        {destination?.options.map(option => {
          const value = draft.destination_options[option.name];
          const fallback = inheritedOptions[option.name];
          return (
            <FormItem
              key={option.name}
              label={option.label}
              help={option.description || undefined}
            >
              {option.kind === 'database' ? (
                <Select
                  ariaLabel={option.label}
                  allowClear
                  options={writable}
                  value={value === undefined ? undefined : Number(value)}
                  placeholder={placeholder(
                    writable.find(d => d.value === Number(fallback))?.label,
                  )}
                  onChange={next =>
                    setOption(option.name, next as number | undefined)
                  }
                />
              ) : (
                <Input
                  aria-label={option.label}
                  value={value === undefined ? '' : String(value)}
                  placeholder={placeholder(fallback)}
                  onChange={e => setOption(option.name, e.target.value)}
                />
              )}
            </FormItem>
          );
        })}
      </Form>
    </Modal>
  );
}
