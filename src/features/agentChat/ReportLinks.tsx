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
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Icons } from '@superset-ui/core/components/Icons';
import { AgentReport } from 'src/features/agentLog/ask';
import { makeUrl } from 'src/utils/navigationUtils';
import { ai } from './aiTheme';

const List = styled.ul`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 1.5}px;
    margin: 0;
    padding: 0;
    list-style: none;
    a {
      display: flex;
      align-items: center;
      gap: ${theme.sizeUnit * 2}px;
      padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
      border: 1px solid ${ai.line};
      border-radius: ${theme.borderRadiusLG}px;
      color: ${ai.ink};
      background: #fff;
      &:hover {
        border-color: ${ai.violet};
        color: ${ai.violet};
      }
      &.answered-from {
        border-color: ${ai.violet};
        background: ${ai.tint};
        .kind {
          color: ${ai.violet};
          font-weight: 600;
        }
      }
    }
    .kind {
      margin-left: auto;
      color: ${ai.muted};
      font-size: ${theme.fontSizeSM}px;
    }
  `}
`;

/** Links to the dashboards and charts the agent found (ag23). */
export default function ReportLinks({ reports }: { reports: AgentReport[] }) {
  if (!reports.length) return null;
  return (
    <nav aria-label={t('Reports found')}>
      <List>
        {reports.map(report => (
          <li key={`${report.kind}-${report.id}`}>
            <a
              href={makeUrl(report.url)}
              className={report.answered_from ? 'answered-from' : undefined}
            >
              {report.kind === 'dashboard' ? (
                <Icons.DashboardOutlined iconSize="m" iconColor={ai.violet} />
              ) : (
                <Icons.BarChartOutlined iconSize="m" iconColor={ai.violet} />
              )}
              <span>{report.title}</span>
              <span className="kind">
                {report.answered_from
                  ? t('Answered from this chart')
                  : report.kind === 'dashboard'
                    ? t('Dashboard')
                    : t('Chart')}
              </span>
            </a>
          </li>
        ))}
      </List>
    </nav>
  );
}
