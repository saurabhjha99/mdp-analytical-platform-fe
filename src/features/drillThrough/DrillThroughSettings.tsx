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
import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import { styled } from '@apache-superset/core/theme';
import { SupersetClient, getClientErrorObject } from '@superset-ui/core';
import { Flex, Modal, Select, Typography } from '@superset-ui/core/components';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import { dashboardInfoChanged } from 'src/dashboard/actions/dashboardInfo';
import { RootState } from 'src/dashboard/types';
import { DRILL_KEY } from './api';

/** A menu entry that opens the dialog: looks like the menu's other items. */
const MenuButton = styled.button`
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  color: inherit;
  width: 100%;
  text-align: left;
  cursor: pointer;
`;

interface DrillThroughSettingsProps {
  dashboardId: number;
  /** Current json metadata of the dashboard (from the store). */
  metadata?: Record<string, unknown>;
}

/** Power BI's drill-through well: the fields this dashboard accepts. */
export function DrillThroughSettings({
  dashboardId,
  metadata,
}: DrillThroughSettingsProps) {
  const dispatch = useDispatch();
  const { addSuccessToast } = useToasts();
  const datasources = useSelector<RootState, RootState['datasources']>(
    state => state.datasources,
  );
  const current = ((metadata?.[DRILL_KEY] as { fields?: string[] } | undefined)
    ?.fields ?? []) as string[];
  const [show, setShow] = useState(false);
  const [fields, setFields] = useState<string[]>(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Every column of the dashboard's datasets, once each.
  const options = useMemo(() => {
    const seen = new Map<string, string>();
    Object.values(datasources ?? {}).forEach(datasource =>
      (datasource?.columns ?? []).forEach(
        (column: { column_name: string; verbose_name?: string | null }) => {
          if (!seen.has(column.column_name)) {
            seen.set(
              column.column_name,
              column.verbose_name || column.column_name,
            );
          }
        },
      ),
    );
    return Array.from(seen, ([value, label]) => ({
      value,
      label: label === value ? value : `${label} (${value})`,
    }));
  }, [datasources]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { json } = await SupersetClient.get({
        endpoint: `/api/v1/dashboard/${dashboardId}`,
      });
      const raw = (json as { result: { json_metadata?: string } }).result
        .json_metadata;
      const stored = raw ? JSON.parse(raw) : {};
      const next = { ...stored, [DRILL_KEY]: { fields } };
      await SupersetClient.put({
        endpoint: `/api/v1/dashboard/${dashboardId}`,
        jsonPayload: { json_metadata: JSON.stringify(next) },
      });
      type Info = Parameters<typeof dashboardInfoChanged>[0];
      dispatch(
        dashboardInfoChanged({
          metadata: {
            ...metadata,
            [DRILL_KEY]: { fields },
          } as unknown as Info['metadata'],
        }),
      );
      addSuccessToast(
        fields.length
          ? t('Other dashboards can drill through to this one')
          : t('Drill-through turned off'),
      );
      setShow(false);
    } catch (response) {
      const err = await getClientErrorObject(response as Response);
      setError(
        typeof err.message === 'string'
          ? err.message
          : err.error || t('Could not save'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <MenuButton
        type="button"
        data-test="drill-through-settings"
        onClick={() => {
          setFields(current);
          setShow(true);
        }}
      >
        {t('Drill-through settings')}
      </MenuButton>
      <Modal
        show={show}
        onHide={() => setShow(false)}
        title={t('Drill-through settings')}
        primaryButtonName={t('Save')}
        onHandledPrimaryAction={save}
        primaryButtonLoading={saving}
        destroyOnHidden
      >
        <Flex vertical gap="middle">
          <Typography.Text>
            {t(
              'Choose the fields this dashboard is about. Right-clicking a value of one of them on another dashboard then offers "Drill through" to this one, filtered to that value.',
            )}
          </Typography.Text>
          <Select
            ariaLabel={t('Drill-through fields')}
            mode="multiple"
            placeholder={t('Fields this dashboard accepts')}
            value={fields}
            options={options}
            onChange={value => setFields(value as string[])}
          />
          {error && <Alert type="error" message={error} />}
        </Flex>
      </Modal>
    </>
  );
}
