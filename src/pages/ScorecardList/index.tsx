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
import { Link, useHistory } from 'react-router-dom';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  EmptyState,
  Loading,
  Table,
  Typography,
} from '@superset-ui/core/components';
import { TableSize } from '@superset-ui/core/components/Table';
import SubMenu from 'src/features/home/SubMenu';
import { listCards, ScorecardSummary } from 'src/features/scorecards/api';
import { CardModal } from 'src/features/scorecards/modals';

const Body = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit * 4}px;
  `}
`;

/** The scorecards the user can see (sd11). */
export default function ScorecardList() {
  const history = useHistory();
  const [rows, setRows] = useState<ScorecardSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    listCards()
      .then(setRows)
      .catch(e => setError((e as Error).message));
  }, []);
  return (
    <>
      <SubMenu
        name={t('Scorecards')}
        buttons={[
          {
            name: t('New scorecard'),
            buttonStyle: 'primary',
            onClick: () => setCreating(true),
          },
        ]}
      />
      <Body>
        {error && <Alert type="error" message={error} />}
        {!error && !rows && <Loading position="inline-centered" />}
        {rows?.length === 0 && (
          <EmptyState
            size="large"
            title={t('No scorecards yet')}
            description={t(
              'Track goals against targets, with owners, due dates and check-ins.',
            )}
          />
        )}
        {rows && rows.length > 0 && (
          <Table<ScorecardSummary>
            data={rows}
            rowKey="uuid"
            size={TableSize.Middle}
            pagination={false}
            columns={[
              {
                title: t('Name'),
                dataIndex: 'name',
                key: 'name',
                render: (name: string, row: ScorecardSummary) => (
                  <Link to={`/scorecard/${row.uuid}/`}>{name}</Link>
                ),
              },
              {
                title: t('Description'),
                dataIndex: 'description',
                key: 'description',
                render: (text: string | null) => (
                  <Typography.Text type="secondary" ellipsis>
                    {text}
                  </Typography.Text>
                ),
              },
              { title: t('Goals'), dataIndex: 'goal_count', key: 'goal_count' },
              { title: t('Author'), dataIndex: 'author', key: 'author' },
            ]}
          />
        )}
      </Body>
      {creating && (
        <CardModal
          onClose={() => setCreating(false)}
          onSaved={card => history.push(`/scorecard/${card.uuid}/`)}
        />
      )}
    </>
  );
}
