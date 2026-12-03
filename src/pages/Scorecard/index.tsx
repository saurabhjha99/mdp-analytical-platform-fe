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
import { useHistory, useParams } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import { getNumberFormatter } from '@superset-ui/core';
import {
  Button,
  Flex,
  Loading,
  Modal,
  Tag,
  Typography,
} from '@superset-ui/core/components';
import SubMenu from 'src/features/home/SubMenu';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import {
  deleteCard,
  deleteGoal,
  Goal,
  loadCard,
  ScorecardDetail,
  STATUSES,
} from 'src/features/scorecards/api';
import {
  CardModal,
  CheckInModal,
  GoalModal,
} from 'src/features/scorecards/modals';

const Body = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 4}px;
    .sc-counts {
      display: flex;
      flex-wrap: wrap;
      gap: ${theme.sizeUnit * 2}px;
      margin: ${theme.sizeUnit * 3}px 0;
    }
    .sc-goal {
      background: ${theme.colorBgContainer};
      border: 1px solid ${theme.colorBorderSecondary};
      border-radius: ${theme.borderRadiusLG}px;
      padding: ${theme.sizeUnit * 4}px;
      margin-bottom: ${theme.sizeUnit * 3}px;
    }
    .sc-main {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.5fr) 120px 310px;
      gap: ${theme.sizeUnit * 4}px;
      align-items: center;
    }
    progress {
      display: block;
      width: 100%;
      accent-color: ${theme.colorPrimary};
    }
    .sc-history {
      margin-top: ${theme.sizeUnit * 3}px;
      padding-top: ${theme.sizeUnit * 3}px;
      border-top: 1px solid ${theme.colorBorderSecondary};
    }
  `}
`;

type Open =
  | { what: 'card' }
  | { what: 'delete-card' }
  | { what: 'goal' | 'check-in' | 'delete-goal'; goal?: Goal };

function GoalRow({
  goal,
  canEdit,
  onOpen,
}: {
  goal: Goal;
  canEdit: boolean;
  onOpen: (open: Open) => void;
}) {
  const [history, setHistory] = useState(false);
  const format = getNumberFormatter(goal.number_format || 'SMART_NUMBER');
  const status = goal.status && STATUSES[goal.status];
  const percent = Math.round(
    Math.min(Math.max(goal.progress ?? 0, 0), 1) * 100,
  );
  return (
    <div className="sc-goal" data-test="scorecard-goal">
      <div className="sc-main">
        <Flex vertical>
          <Typography.Text strong>{goal.name}</Typography.Text>
          <Typography.Text type="secondary">
            {[
              goal.owner.name,
              goal.due_date && t('due %s', goal.due_date),
              goal.chart && t('from %s', goal.chart.name),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Typography.Text>
        </Flex>
        <div>
          {goal.value_hidden ? (
            <Typography.Text type="secondary">
              {t('Value not available to you')}
            </Typography.Text>
          ) : (
            <>
              <strong>{goal.value === null ? '–' : format(goal.value)}</strong>
              <Typography.Text type="secondary">
                {' / '}
                {format(goal.target)}
                {goal.lower_is_better && ` ${t('or less')}`}
              </Typography.Text>
              <progress
                aria-label={t('Progress of %s', goal.name)}
                value={percent}
                max={100}
              />
            </>
          )}
        </div>
        <div>{status && <Tag color={status.color}>{status.label}</Tag>}</div>
        <Flex gap="small">
          {goal.can_check_in && (
            <Button
              buttonStyle="secondary"
              buttonSize="small"
              onClick={() => onOpen({ what: 'check-in', goal })}
            >
              {t('Check in')}
            </Button>
          )}
          {goal.check_ins.length > 0 && (
            <Button
              buttonStyle="link"
              buttonSize="small"
              aria-expanded={history}
              onClick={() => setHistory(!history)}
            >
              {t('History (%s)', goal.check_ins.length)}
            </Button>
          )}
          {canEdit && (
            <>
              <Button
                buttonStyle="link"
                buttonSize="small"
                onClick={() => onOpen({ what: 'goal', goal })}
              >
                {t('Edit')}
              </Button>
              <Button
                buttonStyle="link"
                buttonSize="small"
                onClick={() => onOpen({ what: 'delete-goal', goal })}
              >
                {t('Delete')}
              </Button>
            </>
          )}
        </Flex>
      </div>
      {history && (
        <div className="sc-history">
          {goal.check_ins.map(c => (
            <Flex key={c.id} gap="small" align="center" wrap="wrap">
              <Typography.Text type="secondary">
                {c.on?.slice(0, 10)} {c.by}
              </Typography.Text>
              {c.value !== null && <strong>{format(c.value)}</strong>}
              {c.status && (
                <Tag color={STATUSES[c.status].color}>
                  {STATUSES[c.status].label}
                </Tag>
              )}
              <span>{c.note}</span>
            </Flex>
          ))}
        </div>
      )}
    </div>
  );
}

/** One scorecard: its goals, their progress and check-ins (sd11). */
export default function Scorecard() {
  const { uuid } = useParams<{ uuid: string }>();
  const history = useHistory();
  const { addDangerToast } = useToasts();
  const [card, setCard] = useState<ScorecardDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const load = useCallback(
    () =>
      loadCard(uuid)
        .then(setCard)
        .catch(e => setError((e as Error).message)),
    [uuid],
  );
  useEffect(() => {
    load();
  }, [load]);

  const saved = () => {
    setOpen(null);
    load();
  };
  const remove = async () => {
    try {
      if (open?.what === 'delete-goal' && open.goal) {
        await deleteGoal(uuid, open.goal.id);
        saved();
      } else {
        await deleteCard(uuid);
        history.push('/scorecard/list/');
      }
    } catch (e) {
      setOpen(null);
      addDangerToast((e as Error).message);
    }
  };
  const counts = Object.entries(STATUSES)
    .map(([key, s]) => ({
      ...s,
      count: card?.goals.filter(g => g.status === key).length ?? 0,
    }))
    .filter(s => s.count);

  return (
    <>
      <SubMenu
        name={card?.name ?? t('Scorecard')}
        buttons={
          card?.can_edit
            ? [
                {
                  name: t('Delete'),
                  buttonStyle: 'link',
                  onClick: () => setOpen({ what: 'delete-card' }),
                },
                {
                  name: t('Edit'),
                  buttonStyle: 'secondary',
                  onClick: () => setOpen({ what: 'card' }),
                },
                {
                  name: t('New goal'),
                  buttonStyle: 'primary',
                  onClick: () => setOpen({ what: 'goal' }),
                },
              ]
            : []
        }
      />
      <Body>
        {error && <Alert type="error" message={error} />}
        {!error && !card && <Loading position="inline-centered" />}
        {card && (
          <>
            {card.description && (
              <Typography.Text type="secondary">
                {card.description}
              </Typography.Text>
            )}
            <div className="sc-counts">
              {counts.map(s => (
                <Tag key={s.label} color={s.color}>
                  {s.label}: {s.count}
                </Tag>
              ))}
            </div>
            {!card.goals.length && (
              <Typography.Text>{t('No goals yet.')}</Typography.Text>
            )}
            {card.goals.map(goal => (
              <GoalRow
                key={goal.id}
                goal={goal}
                canEdit={card.can_edit}
                onOpen={setOpen}
              />
            ))}
          </>
        )}
      </Body>
      {open?.what === 'card' && card && (
        <CardModal card={card} onClose={() => setOpen(null)} onSaved={saved} />
      )}
      {open?.what === 'goal' && (
        <GoalModal
          uuid={uuid}
          goal={open.goal}
          onClose={() => setOpen(null)}
          onSaved={saved}
        />
      )}
      {open?.what === 'check-in' && open.goal && (
        <CheckInModal
          uuid={uuid}
          goal={open.goal}
          onClose={() => setOpen(null)}
          onSaved={saved}
        />
      )}
      {(open?.what === 'delete-goal' || open?.what === 'delete-card') && (
        <Modal
          show
          onHide={() => setOpen(null)}
          name="scorecard-delete"
          title={t(
            'Delete %s?',
            open.what === 'delete-goal' ? open.goal?.name : card?.name,
          )}
          primaryButtonName={t('Delete')}
          primaryButtonStyle="danger"
          onHandledPrimaryAction={remove}
        >
          {open.what === 'delete-goal'
            ? t('Its check-ins are deleted too.')
            : t('Its goals and check-ins are deleted too.')}
        </Modal>
      )}
    </>
  );
}
