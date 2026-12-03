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
import { useCallback, useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { Alert } from '@apache-superset/core/components';
import { getNumberFormatter } from '@superset-ui/core';
import {
  Button,
  Divider,
  Flex,
  InputNumber,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import getBootstrapData from 'src/utils/getBootstrapData';
import { createKpiAlert, listMine, MySubscription, Operator } from './api';
import { browserTimezone, Schedule, toCron } from './schedule';
import { ScheduleFields } from './ScheduleFields';
import { AlertList, OPERATORS } from './SubscribeModal';

/** Big Number cards: the visuals a KPI alert can watch. */
export const KPI_VIZ_TYPES = ['big_number_total', 'big_number'];

const formatNumber = getNumberFormatter('SMART_NUMBER');

export interface KpiAlertModalProps {
  show: boolean;
  onHide: () => void;
  chartId: number;
  chartName: string;
  /** The dashboard the card is on, when set from a dashboard. */
  dashboardId?: number;
}

/** Power BI-style data alert: "email me when this card goes above X". */
export function KpiAlertModal({
  show,
  onHide,
  chartId,
  chartName,
  dashboardId,
}: KpiAlertModalProps) {
  const { addSuccessToast } = useToasts();
  const [op, setOp] = useState<Operator>('>');
  const [threshold, setThreshold] = useState<number | null>(null);
  const [schedule, setSchedule] = useState<Schedule>({
    frequency: 'hourly',
    hour: 9,
    minute: 0,
    weekday: 1,
    monthDay: 1,
  });
  const [alerts, setAlerts] = useState<MySubscription[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timezone = browserTimezone();
  const email = getBootstrapData().user?.email;

  const load = useCallback(
    () =>
      listMine({ chartId })
        .then(items =>
          setAlerts(items.filter(item => item.kpi_chart_id === chartId)),
        )
        .catch(err => setError(err.message)),
    [chartId],
  );

  useEffect(() => {
    if (show) load();
  }, [show, load]);

  const save = async () => {
    if (threshold === null) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createKpiAlert({
        chartId,
        dashboardId,
        op,
        threshold,
        crontab: toCron(schedule),
        timezone,
      });
      addSuccessToast(
        created.current_value === null
          ? t('Alert set')
          : t(
              'Alert set. %s is %s now.',
              chartName,
              formatNumber(created.current_value),
            ),
      );
      setThreshold(null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={t('Alert on "%s"', chartName)}
      width={580}
      destroyOnHidden
      footer={
        <Flex justify="end" gap="small">
          <Button buttonStyle="secondary" onClick={onHide}>
            {t('Close')}
          </Button>
          <Button
            buttonStyle="primary"
            onClick={save}
            loading={busy}
            disabled={threshold === null}
            data-test="kpi-alert-save"
          >
            {t('Set alert')}
          </Button>
        </Flex>
      }
    >
      {error && (
        <Alert type="error" message={error} style={{ marginBottom: 12 }} />
      )}
      <Flex vertical gap="middle">
        <Typography.Text>
          {t(
            'Get an email with the card when its value crosses a threshold. The alert sees the same data you see.',
          )}
        </Typography.Text>
        <Flex vertical gap={4}>
          <Typography.Text strong>{t('Condition')}</Typography.Text>
          <Flex gap="small" align="center" wrap="wrap">
            <Typography.Text>{t('When the value')}</Typography.Text>
            <div style={{ width: 160 }}>
              <Select
                ariaLabel={t('Condition')}
                value={op}
                options={OPERATORS}
                onChange={value => setOp(value as Operator)}
              />
            </div>
            <InputNumber
              aria-label={t('Threshold')}
              placeholder={t('Threshold')}
              value={threshold}
              onChange={value =>
                setThreshold(typeof value === 'number' ? value : null)
              }
              style={{ width: 180 }}
            />
          </Flex>
        </Flex>
        <Flex vertical gap={4}>
          <Typography.Text strong>{t('Check')}</Typography.Text>
          <ScheduleFields
            value={schedule}
            onChange={setSchedule}
            timezone={timezone}
            frequencies={['hourly', 'daily', 'weekdays']}
          />
        </Flex>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t('Alerts are emailed to %s only.', email ?? t('you'))}
        </Typography.Text>
        {alerts.length > 0 && (
          <>
            <Divider style={{ margin: 0 }} />
            <Flex vertical gap={4}>
              <Typography.Text strong>
                {t('Your alerts on this card')}
              </Typography.Text>
              <AlertList alerts={alerts} onChanged={load} />
            </Flex>
          </>
        )}
      </Flex>
    </Modal>
  );
}
