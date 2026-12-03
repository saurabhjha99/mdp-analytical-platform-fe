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
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  FeatureFlag,
  getNumberFormatter,
  isFeatureEnabled,
} from '@superset-ui/core';
import {
  Button,
  Checkbox,
  Divider,
  Flex,
  Loading,
  Modal,
  Select,
  Switch,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import { findPermission } from 'src/utils/findPermission';
import getBootstrapData from 'src/utils/getBootstrapData';
import {
  listMine,
  MySubscription,
  Operator,
  ReportFormat,
  subscribe,
  Target,
  unsubscribe,
  updateMine,
} from './api';
import {
  browserTimezone,
  DEFAULT_SCHEDULE,
  describeCron,
  fromCron,
  Schedule,
  toCron,
} from './schedule';
import { ScheduleFields } from './ScheduleFields';

type Roles = Record<string, [string, string][]> | undefined;

/** Email subscriptions are on and the user may manage their own. */
export const canSubscribe = (roles: Roles) =>
  isFeatureEnabled(FeatureFlag.AlertReports) &&
  Boolean(findPermission('can_write', 'MySubscription', roles));

export const OPERATORS: { value: Operator; label: string }[] = [
  { value: '>', label: t('is above') },
  { value: '>=', label: t('is at or above') },
  { value: '<', label: t('is below') },
  { value: '<=', label: t('is at or below') },
  { value: '==', label: t('equals') },
  { value: '!=', label: t('is not') },
];

const formatNumber = getNumberFormatter('SMART_NUMBER');

/** "Total Revenue is above 5M, checked every hour at minute 00" */
export function describeAlert(alert: MySubscription): string {
  const op = OPERATORS.find(o => o.value === alert.op)?.label ?? alert.op;
  return t(
    'When the value %s %s · checked %s',
    op,
    alert.threshold === null ? '' : formatNumber(alert.threshold),
    describeCron(alert.crontab).toLowerCase(),
  );
}

export const Row = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
    padding: ${theme.sizeUnit * 2}px 0;
    border-bottom: 1px solid ${theme.colorBorderSecondary};
    &:last-of-type {
      border-bottom: none;
    }
  `}
`;

interface AlertListProps {
  alerts: MySubscription[];
  onChanged: () => void;
}

/** The user's KPI alerts with pause and delete. */
export function AlertList({ alerts, onChanged }: AlertListProps) {
  const { addDangerToast } = useToasts();
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      onChanged();
    } catch (err) {
      addDangerToast((err as Error).message);
    }
  };
  return (
    <div data-test="my-alerts">
      {alerts.map(alert => (
        <Row key={alert.id}>
          <Flex vertical style={{ flex: 1, minWidth: 0 }}>
            <Typography.Text strong ellipsis>
              {alert.name}
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {describeAlert(alert)}
            </Typography.Text>
          </Flex>
          <Switch
            size="small"
            checked={alert.active}
            aria-label={t('Alert %s on', alert.name)}
            onChange={active => run(() => updateMine(alert.id, { active }))}
          />
          <Button
            buttonStyle="link"
            buttonSize="xsmall"
            aria-label={t('Delete alert %s', alert.name)}
            icon={<Icons.DeleteOutlined iconSize="m" />}
            onClick={() => run(() => unsubscribe(alert.id))}
          />
        </Row>
      ))}
    </div>
  );
}

const FORMATS: Record<'dashboard' | 'chart', ReportFormat[]> = {
  dashboard: ['PDF', 'PNG'],
  chart: ['PNG', 'PDF', 'CSV', 'XLSX'],
};
const FORMAT_LABELS: Record<ReportFormat, string> = {
  PNG: t('Image (PNG)'),
  PDF: t('PDF'),
  CSV: t('CSV data'),
  XLSX: t('Excel data'),
};

export interface SubscribeModalProps {
  show: boolean;
  onHide: () => void;
  kind: 'dashboard' | 'chart';
  target: Target;
  title: string;
}

/** Power BI-style "Subscribe": email me this dashboard or chart on a schedule. */
export function SubscribeModal({
  show,
  onHide,
  kind,
  target,
  title,
}: SubscribeModalProps) {
  const { addSuccessToast } = useToasts();
  const [items, setItems] = useState<MySubscription[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<Schedule>(DEFAULT_SCHEDULE);
  const [format, setFormat] = useState<ReportFormat>(FORMATS[kind][0]);
  const [aiSummary, setAiSummary] = useState(false);
  const [busy, setBusy] = useState(false);
  const timezone = browserTimezone();
  const email = getBootstrapData().user?.email;
  const noun = kind === 'dashboard' ? t('dashboard') : t('chart');

  const mine = items?.find(item => item.kind === 'subscription') ?? null;
  const alerts = items?.filter(item => item.kind === 'kpi_alert') ?? [];

  const load = useCallback(
    () =>
      listMine(target)
        .then(result => {
          setItems(result);
          const current = result.find(item => item.kind === 'subscription');
          if (current) {
            setSchedule(fromCron(current.crontab) ?? DEFAULT_SCHEDULE);
            setFormat(current.report_format);
            setAiSummary(Boolean(current.ai_summary));
          }
        })
        .catch(err => setError(err.message)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [target.dashboardId, target.chartId],
  );

  useEffect(() => {
    if (show) load();
  }, [show, load]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const crontab = toCron(schedule);
      if (mine) {
        await updateMine(mine.id, {
          crontab,
          timezone,
          report_format: format,
          ai_summary: aiSummary,
        });
        addSuccessToast(t('Subscription updated'));
      } else {
        await subscribe(target, crontab, timezone, format, aiSummary);
        addSuccessToast(t('Subscribed: %s', describeCron(crontab)));
      }
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!mine) return;
    setBusy(true);
    try {
      await unsubscribe(mine.id);
      addSuccessToast(t('Unsubscribed'));
      setSchedule(DEFAULT_SCHEDULE);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (active: boolean) => {
    if (!mine) return;
    try {
      await updateMine(mine.id, { active });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={t('Subscribe to "%s"', title)}
      width={600}
      destroyOnHidden
      footer={
        <Flex justify="space-between">
          {mine ? (
            <Button
              buttonStyle="secondary"
              onClick={remove}
              disabled={busy}
              data-test="unsubscribe"
            >
              {t('Unsubscribe')}
            </Button>
          ) : (
            <span />
          )}
          <Flex gap="small">
            <Button buttonStyle="secondary" onClick={onHide}>
              {t('Close')}
            </Button>
            <Button
              buttonStyle="primary"
              onClick={save}
              loading={busy}
              disabled={!items}
              data-test="subscribe-save"
            >
              {mine ? t('Save changes') : t('Subscribe')}
            </Button>
          </Flex>
        </Flex>
      }
    >
      {error && (
        <Alert type="error" message={error} style={{ marginBottom: 12 }} />
      )}
      {!items && !error && <Loading position="inline-centered" />}
      {items && (
        <Flex vertical gap="middle">
          {mine ? (
            <Flex justify="space-between" align="center" data-test="subscribed">
              <Typography.Text>
                {mine.active
                  ? t('You get this %s by email.', noun)
                  : t('Your subscription is paused.')}
              </Typography.Text>
              <Flex gap={6} align="center">
                <Switch
                  size="small"
                  checked={mine.active}
                  onChange={toggle}
                  aria-label={t('Subscription on')}
                />
                <Typography.Text>{t('Active')}</Typography.Text>
              </Flex>
            </Flex>
          ) : (
            <Typography.Text>
              {t('Get this %s by email on a schedule.', noun)}
            </Typography.Text>
          )}
          <Flex vertical gap={4}>
            <Typography.Text strong>{t('Send to')}</Typography.Text>
            <Typography.Text>
              {email ?? t('your email address')}
              <Typography.Text type="secondary">
                {' '}
                {t('(subscriptions go to you only)')}
              </Typography.Text>
            </Typography.Text>
          </Flex>
          <Flex vertical gap={4}>
            <Typography.Text strong>{t('Schedule')}</Typography.Text>
            <ScheduleFields
              value={schedule}
              onChange={setSchedule}
              timezone={timezone}
            />
          </Flex>
          <Flex vertical gap={4}>
            <Typography.Text strong>{t('Attach as')}</Typography.Text>
            <div style={{ width: 200 }}>
              <Select
                ariaLabel={t('Attach as')}
                value={format}
                options={FORMATS[kind].map(value => ({
                  value,
                  label: FORMAT_LABELS[value],
                }))}
                onChange={value => setFormat(value as ReportFormat)}
              />
            </div>
          </Flex>
          <Checkbox
            checked={aiSummary}
            onChange={e => setAiSummary(e.target.checked)}
            data-test="subscription-ai-summary"
          >
            {t('Add a short summary at the top of each email')}
          </Checkbox>
          <Typography.Text type="secondary" style={{ marginTop: -8 }}>
            {t(
              'Written from the %s’s data when it is sent: by the language model if your administrator has turned AI on, otherwise from statistics.',
              noun,
            )}
          </Typography.Text>
          {alerts.length > 0 && (
            <>
              <Divider style={{ margin: 0 }} />
              <Flex vertical gap={4}>
                <Typography.Text strong>
                  {t('Your alerts on this %s', noun)}
                </Typography.Text>
                <AlertList alerts={alerts} onChanged={load} />
              </Flex>
            </>
          )}
        </Flex>
      )}
    </Modal>
  );
}
