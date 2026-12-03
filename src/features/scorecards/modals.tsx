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
import { useEffect, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Checkbox,
  Flex,
  Input,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import {
  CardBody,
  checkIn,
  Choices,
  Goal,
  GoalStatus,
  loadChoices,
  saveCard,
  saveGoal,
  ScorecardDetail,
  searchCharts,
  STATUSES,
} from './api';

const Labelled = styled.div`
  ${({ theme }) => css`
    flex: 1;
    min-width: 0;
    > span:first-of-type {
      display: block;
      margin-bottom: ${theme.sizeUnit}px;
    }
  `}
`;

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <Labelled>
    <Typography.Text>{label}</Typography.Text>
    {children}
  </Labelled>
);

/** A number typed into a box; empty is none. */
export const toNumber = (text: string) =>
  text.trim() === '' || !Number.isFinite(Number(text)) ? null : Number(text);

const toText = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

/** Runs a save: closes on success, shows why on failure. */
function useSave(work: () => Promise<unknown>, done: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await work();
      done();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };
  return { error, saving, save };
}

export function CardModal({
  card,
  onClose,
  onSaved,
}: {
  card?: ScorecardDetail;
  onClose: () => void;
  onSaved: (card: ScorecardDetail) => void;
}) {
  const [body, setBody] = useState<CardBody>({
    name: card?.name ?? '',
    description: card?.description ?? '',
    view_roles: card?.view_roles ?? [],
  });
  const [roles, setRoles] = useState<string[]>([]);
  useEffect(() => {
    loadChoices()
      .then(c => setRoles(c.roles))
      .catch(() => setRoles([]));
  }, []);
  const { error, saving, save } = useSave(
    async () => onSaved(await saveCard(body, card?.uuid)),
    () => undefined,
  );
  return (
    <Modal
      show
      onHide={onClose}
      name="scorecard-form"
      title={card ? t('Edit scorecard') : t('New scorecard')}
      primaryButtonName={t('Save')}
      primaryButtonLoading={saving}
      disablePrimaryButton={!body.name.trim()}
      onHandledPrimaryAction={save}
    >
      <Flex vertical gap="middle">
        {error && <Alert type="error" message={error} />}
        <Field label={t('Name')}>
          <Input
            aria-label={t('Name')}
            value={body.name}
            onChange={e => setBody({ ...body, name: e.target.value })}
          />
        </Field>
        <Field label={t('Description')}>
          <Input.TextArea
            aria-label={t('Description')}
            value={body.description ?? ''}
            onChange={e => setBody({ ...body, description: e.target.value })}
          />
        </Field>
        <Field label={t('Roles that can see it')}>
          <Select
            ariaLabel={t('Roles that can see it')}
            mode="multiple"
            value={body.view_roles}
            options={roles.map(r => ({ value: r, label: r }))}
            placeholder={t('Only you, goal owners and Admins')}
            onChange={v => setBody({ ...body, view_roles: v as string[] })}
          />
        </Field>
      </Flex>
    </Modal>
  );
}

export function GoalModal({
  uuid,
  goal,
  onClose,
  onSaved,
}: {
  uuid: string;
  goal?: Goal;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? '');
  const [owner, setOwner] = useState<number | null>(goal?.owner.id ?? null);
  const [chart, setChart] = useState<number | null>(goal?.chart?.id ?? null);
  const [start, setStart] = useState(toText(goal?.start_value));
  const [target, setTarget] = useState(toText(goal?.target));
  const [lower, setLower] = useState(goal?.lower_is_better ?? false);
  const [from, setFrom] = useState(goal?.start_date ?? '');
  const [due, setDue] = useState(goal?.due_date ?? '');
  const [format, setFormat] = useState(goal?.number_format ?? '');
  const [people, setPeople] = useState<Choices['people']>(
    goal?.owner.id ? [{ id: goal.owner.id, name: goal.owner.name ?? '' }] : [],
  );
  const [charts, setCharts] = useState<{ value: number; label: string }[]>(
    goal?.chart ? [{ value: goal.chart.id, label: goal.chart.name }] : [],
  );
  const findPeople = (q: string) =>
    loadChoices(q)
      .then(c =>
        setPeople(all => [
          ...c.people,
          ...all.filter(p => !c.people.some(f => f.id === p.id)),
        ]),
      )
      .catch(() => undefined);
  const findCharts = (q: string) =>
    searchCharts(q)
      .then(found =>
        setCharts(all => [
          ...found,
          ...all.filter(c => !found.some(f => f.value === c.value)),
        ]),
      )
      .catch(() => undefined);
  useEffect(() => {
    findPeople('');
    findCharts('');
  }, []);
  const { error, saving, save } = useSave(
    () =>
      saveGoal(
        uuid,
        {
          name,
          owner_id: owner,
          chart_id: chart,
          start_value: toNumber(start),
          target: toNumber(target) as number,
          lower_is_better: lower,
          start_date: from || null,
          due_date: due || null,
          number_format: format || null,
        },
        goal?.id,
      ),
    onSaved,
  );
  return (
    <Modal
      show
      onHide={onClose}
      name="goal-form"
      title={goal ? t('Edit goal') : t('New goal')}
      primaryButtonName={t('Save')}
      primaryButtonLoading={saving}
      disablePrimaryButton={!name.trim() || toNumber(target) === null}
      onHandledPrimaryAction={save}
      width={640}
    >
      <Flex vertical gap="middle">
        {error && <Alert type="error" message={error} />}
        <Flex gap="middle">
          <Field label={t('Goal')}>
            <Input
              aria-label={t('Goal')}
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </Field>
          <Field label={t('Owner')}>
            <Select
              ariaLabel={t('Owner')}
              allowClear
              showSearch
              value={owner ?? undefined}
              options={people.map(p => ({ value: p.id, label: p.name }))}
              onSearch={findPeople}
              onChange={v => setOwner(v ? Number(v) : null)}
            />
          </Field>
        </Flex>
        <Field label={t('Current value from')}>
          <Select
            ariaLabel={t('Current value from')}
            allowClear
            showSearch
            placeholder={t('Check-ins by the owner')}
            value={chart ?? undefined}
            options={charts}
            onSearch={findCharts}
            onChange={v => setChart(v ? Number(v) : null)}
          />
        </Field>
        <Typography.Text type="secondary">
          {t(
            'A linked Big Number chart is read as each person looking: people without access to it don’t see the value.',
          )}
        </Typography.Text>
        <Flex gap="middle">
          <Field label={t('Start value')}>
            <Input
              aria-label={t('Start value')}
              type="number"
              step="any"
              value={start}
              onChange={e => setStart(e.target.value)}
            />
          </Field>
          <Field label={t('Target')}>
            <Input
              aria-label={t('Target')}
              type="number"
              step="any"
              value={target}
              onChange={e => setTarget(e.target.value)}
            />
          </Field>
          <Field label={t('Number format')}>
            <Input
              aria-label={t('Number format')}
              placeholder=",d  .1%"
              value={format}
              onChange={e => setFormat(e.target.value)}
            />
          </Field>
        </Flex>
        <Checkbox checked={lower} onChange={e => setLower(e.target.checked)}>
          {t('Lower is better')}
        </Checkbox>
        <Flex gap="middle">
          <Field label={t('Start date')}>
            <Input
              aria-label={t('Start date')}
              type="date"
              value={from}
              onChange={e => setFrom(e.target.value)}
            />
          </Field>
          <Field label={t('Due date')}>
            <Input
              aria-label={t('Due date')}
              type="date"
              value={due}
              onChange={e => setDue(e.target.value)}
            />
          </Field>
        </Flex>
      </Flex>
    </Modal>
  );
}

export function CheckInModal({
  uuid,
  goal,
  onClose,
  onSaved,
}: {
  uuid: string;
  goal: Goal;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<GoalStatus | null>(null);
  const [note, setNote] = useState('');
  const { error, saving, save } = useSave(
    () =>
      checkIn(uuid, goal.id, {
        value: toNumber(value),
        status,
        note: note.trim() || null,
      }),
    onSaved,
  );
  return (
    <Modal
      show
      onHide={onClose}
      name="goal-check-in"
      title={t('Check in: %s', goal.name)}
      primaryButtonName={t('Save')}
      primaryButtonLoading={saving}
      disablePrimaryButton={toNumber(value) === null && !status && !note.trim()}
      onHandledPrimaryAction={save}
    >
      <Flex vertical gap="middle">
        {error && <Alert type="error" message={error} />}
        {!goal.chart && (
          <Field label={t('Value')}>
            <Input
              aria-label={t('Value')}
              type="number"
              step="any"
              value={value}
              onChange={e => setValue(e.target.value)}
            />
          </Field>
        )}
        <Field label={t('Status')}>
          <Select
            ariaLabel={t('Status')}
            allowClear
            placeholder={t('Work it out from the value and dates')}
            value={status ?? undefined}
            options={Object.entries(STATUSES).map(([key, s]) => ({
              value: key,
              label: s.label,
            }))}
            onChange={v => setStatus((v as GoalStatus) ?? null)}
          />
        </Field>
        <Field label={t('Note')}>
          <Input.TextArea
            aria-label={t('Note')}
            value={note}
            onChange={e => setNote(e.target.value)}
          />
        </Field>
      </Flex>
    </Modal>
  );
}
