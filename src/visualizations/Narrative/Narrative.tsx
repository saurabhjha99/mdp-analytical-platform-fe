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
import { getClientErrorObject, SupersetClient } from '@superset-ui/core';
import { Button, Loading } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import buildQuery from './buildQuery';
import { NarrativeProps } from './transformProps';

const SIZES = { small: 1, medium: 1.25, large: 1.6 };

const Wrapper = styled.div<{ scale: number }>`
  ${({ theme, scale }) => css`
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: ${theme.sizeUnit * 2}px;
    overflow: auto;
    .narrative-text {
      flex: 1;
      margin: 0;
      font-size: ${theme.fontSize * scale}px;
      line-height: 1.6;
      color: ${theme.colorText};
      white-space: pre-wrap;
    }
    .narrative-foot {
      display: flex;
      align-items: center;
      gap: ${theme.sizeUnit * 2}px;
      margin-top: ${theme.sizeUnit * 2}px;
      font-size: ${theme.fontSizeSM}px;
      color: ${theme.colorTextTertiary};
    }
    .narrative-error {
      color: ${theme.colorError};
    }
  `}
`;

type State =
  | { status: 'loading' }
  | { status: 'done'; text: string; source: 'model' | 'statistics' }
  | { status: 'error'; message: string };

/** Power BI's narrative visual: the chart's data in a few sentences. */
export default function Narrative(props: NarrativeProps) {
  const {
    formData,
    width,
    height,
    metrics,
    x,
    dimension,
    labels,
    title,
    useAi,
    fontSize,
  } = props;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [refresh, setRefresh] = useState(0);
  const key = JSON.stringify([formData, useAi, refresh]);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const { json } = await SupersetClient.post({
        endpoint: '/api/v1/narrative/',
        jsonPayload: {
          query_context: { ...buildQuery(formData), force: refresh > 0 },
          metrics,
          x,
          dimension,
          labels,
          title,
          use_ai: useAi,
        },
      });
      const { text, source } = json as {
        text: string;
        source: 'model' | 'statistics';
      };
      setState({ status: 'done', text, source });
    } catch (response) {
      const error = await getClientErrorObject(response);
      setState({
        status: 'error',
        message:
          error.message || error.error || t('Could not describe the data'),
      });
    }
    // Reload when the chart's query or options change (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Wrapper
      scale={SIZES[fontSize] ?? SIZES.medium}
      style={{ width, height }}
      data-test="narrative-chart"
    >
      {state.status === 'loading' && <Loading position="inline-centered" />}
      {state.status === 'error' && (
        <p className="narrative-text narrative-error">{state.message}</p>
      )}
      {state.status === 'done' && (
        <>
          <p className="narrative-text">{state.text}</p>
          <div className="narrative-foot">
            {state.source === 'model' ? (
              <span>
                {t(
                  'Written by AI from this chart’s data. Check figures that matter.',
                )}
              </span>
            ) : (
              <span>{t('Summary worked out from this chart’s data.')}</span>
            )}
            <Button
              buttonStyle="link"
              buttonSize="xsmall"
              aria-label={t('Write again')}
              icon={<Icons.ReloadOutlined iconSize="s" />}
              onClick={() => setRefresh(n => n + 1)}
            />
          </div>
        </>
      )}
    </Wrapper>
  );
}
