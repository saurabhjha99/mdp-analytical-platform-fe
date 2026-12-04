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
import { useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import { Button, Flex, Typography } from '@superset-ui/core/components';
import { Table, TableSize } from '@superset-ui/core/components/Table';
import PrincipalPicker, {
  PickedPrincipal,
} from 'src/features/viewAs/PrincipalPicker';
import { DraftRule, previewRule, RulePreview } from './ruleApi';

interface Props {
  datasetId?: number;
  disabled: boolean;
  /** The rule as it stands in the form, saved or not. */
  getDraft: () => Promise<DraftRule>;
}

/** Try the rule as a person or role before saving it. */
export default function RuleTester({ datasetId, disabled, getDraft }: Props) {
  const [who, setWho] = useState<PickedPrincipal>({ kind: 'user', id: null });
  const [result, setResult] = useState<RulePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const test = async () => {
    if (!datasetId || who.id === null) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(
        await previewRule(
          datasetId,
          { kind: who.kind, id: who.id },
          await getDraft(),
        ),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const applies = result?.rules.some(r => r.is_draft);
  return (
    <Flex vertical gap="small">
      <PrincipalPicker
        value={who}
        onChange={value => {
          setWho(value);
          setResult(null);
          setError(null);
        }}
      />
      <div>
        <Button
          buttonStyle="secondary"
          buttonSize="small"
          loading={busy}
          disabled={disabled || !datasetId || who.id === null}
          onClick={test}
        >
          {t('Test rule')}
        </Button>
      </div>
      {error && <Alert type="error" message={error} />}
      {result && (
        <div data-test="rule-test-result">
          <Alert
            type={applies ? 'success' : 'info'}
            message={t(
              '%s sees %s of %s rows.',
              result.who.name,
              result.count.toLocaleString(),
              result.total.toLocaleString(),
            )}
            description={
              <>
                {!applies && (
                  <div>{t('This rule does not apply to them.')}</div>
                )}
                {!result.can_open && (
                  <div>
                    {t(
                      'They have no access to this dataset yet, so they would not get this far.',
                    )}
                  </div>
                )}
                {result.filters.map(filter => (
                  <Typography.Text code key={filter}>
                    {filter}
                  </Typography.Text>
                ))}
              </>
            }
          />
          {result.rows.length > 0 && (
            <div
              css={theme => css`
                margin-top: ${theme.sizeUnit * 2}px;
                overflow-x: auto;
              `}
            >
              <Table
                size={TableSize.Small}
                usePagination={false}
                data={result.rows.slice(0, 5).map((row, key) => ({
                  key,
                  ...Object.fromEntries(
                    result.columns.map(c => [c, String(row[c] ?? '')]),
                  ),
                }))}
                columns={result.columns.slice(0, 6).map(c => ({
                  title: c,
                  dataIndex: c,
                  key: c,
                }))}
              />
            </div>
          )}
        </div>
      )}
    </Flex>
  );
}
