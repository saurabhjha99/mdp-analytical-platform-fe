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
import { Loading, Radio } from '@superset-ui/core/components';
import { findInfluencers, Influencers } from '../insights/api';
import { InsightProps } from '../insights/transformProps';

const Panel = styled.div`
  ${({ theme }) => css`
    display: flex;
    flex-direction: column;
    gap: ${theme.sizeUnit * 3}px;
    height: 100%;
    overflow: auto;
    padding: ${theme.sizeUnit * 2}px;
    .ki-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: ${theme.sizeUnit * 2}px;
      flex-wrap: wrap;
      color: ${theme.colorTextSecondary};
    }
    .ki-item {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 160px;
      gap: ${theme.sizeUnit * 3}px;
      align-items: center;
      padding: ${theme.sizeUnit * 2}px 0;
      border-bottom: 1px solid ${theme.colorBorderSecondary};
    }
    .ki-text {
      color: ${theme.colorText};
    }
    .ki-rows {
      font-size: ${theme.fontSizeSM}px;
      color: ${theme.colorTextTertiary};
    }
    .ki-track {
      height: ${theme.sizeUnit * 3}px;
      border-radius: ${theme.borderRadius}px;
      background: ${theme.colorFillTertiary};
      overflow: hidden;
    }
    .ki-bar {
      height: 100%;
      background: ${theme.colorPrimary};
    }
    .ki-bar.down {
      background: ${theme.colorWarning};
    }
    .ki-error {
      color: ${theme.colorError};
    }
  `}
`;

/** Power BI's key influencers: what raises and lowers a measure. */
export default function KeyInfluencers(props: InsightProps) {
  const { formData, width, height, metric, metricLabel, dimensions, labels } =
    props;
  const { format, minRows, percent } = props;
  const [result, setResult] = useState<Influencers | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [side, setSide] = useState<'increase' | 'decrease'>('increase');
  const key = JSON.stringify([formData, minRows]);

  useEffect(() => {
    let live = true;
    setResult(null);
    setError(null);
    if (!dimensions.length) {
      setError(t('Choose dimensions to explain by.'));
      return undefined;
    }
    findInfluencers(formData, metric, dimensions, minRows, labels, percent)
      .then(r => live && setResult(r))
      .catch(e => live && setError((e as Error).message));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const name = labels[metricLabel] || metricLabel;
  const items = result?.[side] ?? [];
  const max = Math.max(...items.map(i => Math.abs(i.lift)), 0);

  return (
    <Panel style={{ width, height }} data-test="key-influencers">
      {error && <div className="ki-error">{error}</div>}
      {!error && !result && <Loading position="inline-centered" />}
      {result && (
        <>
          <div className="ki-head">
            <Radio.Group
              value={side}
              onChange={e => setSide(e.target.value)}
              aria-label={t('Direction')}
            >
              <Radio.Button value="increase">
                {t('What raises %s', name)}
              </Radio.Button>
              <Radio.Button value="decrease">
                {t('What lowers %s', name)}
              </Radio.Button>
            </Radio.Group>
            <span>
              {t(
                'Overall %s · %s rows',
                format(result.overall),
                result.rows.toLocaleString(),
              )}
            </span>
          </div>
          {!items.length && (
            <div className="ki-rows">
              {t('No segment of at least %s rows moves it this way.', minRows)}
            </div>
          )}
          {items.map(item => (
            <div
              className="ki-item"
              key={`${item.dimension}-${String(item.value)}`}
            >
              <div>
                <div className="ki-text">{item.text}</div>
                <div className="ki-rows">
                  {t('%s rows', item.rows.toLocaleString())}
                </div>
              </div>
              <div className="ki-track" aria-hidden>
                <div
                  className={`ki-bar${side === 'decrease' ? ' down' : ''}`}
                  style={{
                    width: `${max ? (Math.abs(item.lift) / max) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </>
      )}
    </Panel>
  );
}
