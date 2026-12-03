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
import { Button, Dropdown, Loading } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { CellValue, decompose, Level } from '../insights/api';
import { InsightProps } from '../insights/transformProps';

const HIGHEST = '__highest__';

const Tree = styled.div`
  ${({ theme }) => css`
    display: flex;
    gap: ${theme.sizeUnit * 6}px;
    height: 100%;
    overflow: auto;
    padding: ${theme.sizeUnit * 2}px;
    .dt-level {
      flex: 0 0 220px;
      display: flex;
      flex-direction: column;
      gap: ${theme.sizeUnit}px;
    }
    .dt-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: ${theme.sizeUnit * 8}px;
      font-weight: ${theme.fontWeightStrong};
      color: ${theme.colorText};
      border-bottom: 1px solid ${theme.colorBorderSecondary};
    }
    .dt-tag {
      font-size: ${theme.fontSizeSM}px;
      font-weight: normal;
      color: ${theme.colorPrimary};
    }
    .dt-node {
      position: relative;
      display: block;
      width: 100%;
      text-align: left;
      border: 1px solid transparent;
      border-radius: ${theme.borderRadius}px;
      padding: ${theme.sizeUnit}px ${theme.sizeUnit * 2}px;
      background: none;
      cursor: pointer;
      color: ${theme.colorText};
    }
    .dt-node:hover {
      background: ${theme.colorFillTertiary};
    }
    .dt-node.selected {
      border-color: ${theme.colorPrimary};
      background: ${theme.colorPrimaryBg};
    }
    .dt-row {
      display: flex;
      justify-content: space-between;
      gap: ${theme.sizeUnit * 2}px;
      font-size: ${theme.fontSizeSM}px;
    }
    .dt-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .dt-bar {
      height: ${theme.sizeUnit * 1.5}px;
      margin-top: ${theme.sizeUnit}px;
      border-radius: ${theme.borderRadius}px;
      background: ${theme.colorPrimary};
    }
    .dt-root {
      font-size: ${theme.fontSizeLG}px;
    }
    .dt-error {
      color: ${theme.colorError};
      font-size: ${theme.fontSizeSM}px;
    }
  `}
`;

interface LevelState extends Partial<Level> {
  requested: string;
  loading: boolean;
  error?: string;
  selected?: number;
}

const name = (value: CellValue) =>
  value === null || value === '' ? t('(empty)') : String(value);

/** Power BI's decomposition tree: a measure, broken down level by level. */
export default function DecompositionTree(props: InsightProps) {
  const { formData, width, height, metric, metricLabel, dimensions, labels } =
    props;
  const { total, format } = props;
  const [levels, setLevels] = useState<LevelState[]>([]);
  const key = JSON.stringify([formData]);

  // A new query (filters, measure) starts the tree again.
  useEffect(() => setLevels([]), [key]);

  const path = (upto: number) =>
    levels.slice(0, upto).map(level => ({
      column: level.dimension as string,
      value: level.items?.[level.selected ?? -1]?.value ?? null,
    }));
  const used = levels.map(level => level.dimension);
  const free = dimensions.filter(d => !used.includes(d));

  const add = async (requested: string) => {
    const index = levels.length;
    const next = { requested, loading: true };
    setLevels(current => [...current, next]);
    try {
      const level = await decompose(
        formData,
        metric,
        path(index),
        requested === HIGHEST ? null : requested,
        free,
      );
      setLevels(current =>
        current.map((l, i) =>
          i === index ? { ...l, ...level, loading: false } : l,
        ),
      );
    } catch (e) {
      setLevels(current =>
        current.map((l, i) =>
          i === index
            ? { ...l, loading: false, error: (e as Error).message }
            : l,
        ),
      );
    }
  };

  const select = (index: number, item: number) =>
    // Choosing another node drops the levels under the old one.
    setLevels(current =>
      current
        .slice(0, index + 1)
        .map((l, i) => (i === index ? { ...l, selected: item } : l)),
    );

  const addMenu = (disabled: boolean) => (
    <Dropdown
      disabled={disabled || !free.length}
      trigger={['click']}
      menu={{
        items: [
          { key: HIGHEST, label: t('Highest value') },
          { type: 'divider' as const },
          ...free.map(d => ({ key: d, label: labels[d] || d })),
        ],
        onClick: ({ key: chosen }) => add(chosen),
      }}
    >
      <Button
        buttonStyle="link"
        buttonSize="xsmall"
        aria-label={t('Break down')}
        icon={<Icons.PlusCircleOutlined iconSize="m" />}
        disabled={disabled || !free.length}
      />
    </Dropdown>
  );

  const last = levels[levels.length - 1];
  const canGrow = !last || (last.selected !== undefined && !last.loading);

  return (
    <Tree style={{ width, height }} data-test="decomposition-tree">
      <div className="dt-level">
        <div className="dt-head">{labels[metricLabel] || metricLabel}</div>
        <div className="dt-node selected dt-root">
          <div className="dt-row">
            <span>{t('Total')}</span>
            <strong>{format(total)}</strong>
          </div>
          <div className="dt-bar" style={{ width: '100%' }} />
        </div>
        {levels.length === 0 && addMenu(false)}
      </div>
      {levels.map((level, index) => {
        const max = Math.max(
          ...(level.items ?? []).map(i => Math.abs(i.metric ?? 0)),
          0,
        );
        return (
          <div className="dt-level" key={index} data-test={`dt-level-${index}`}>
            <div className="dt-head">
              <span>
                {level.dimension
                  ? labels[level.dimension] || level.dimension
                  : '…'}
                {level.requested === HIGHEST && level.dimension && (
                  <span className="dt-tag"> · {t('highest value')}</span>
                )}
              </span>
              <Button
                buttonStyle="link"
                buttonSize="xsmall"
                aria-label={t('Remove level')}
                icon={<Icons.CloseOutlined iconSize="s" />}
                onClick={() => setLevels(current => current.slice(0, index))}
              />
            </div>
            {level.loading && <Loading position="inline-centered" />}
            {level.error && <div className="dt-error">{level.error}</div>}
            {!level.loading && !level.error && !level.items?.length && (
              <div className="dt-error">{t('No data')}</div>
            )}
            {(level.items ?? []).map((item, i) => (
              <button
                type="button"
                key={`${name(item.value)}-${i}`}
                className={`dt-node${level.selected === i ? ' selected' : ''}`}
                onClick={() => select(index, i)}
                aria-label={`${name(item.value)} ${format(item.metric)}`}
              >
                <div className="dt-row">
                  <span className="dt-name">{name(item.value)}</span>
                  <span>{format(item.metric)}</span>
                </div>
                <div
                  className="dt-bar"
                  style={{
                    width: `${max ? (Math.abs(item.metric ?? 0) / max) * 100 : 0}%`,
                  }}
                />
              </button>
            ))}
            {index === levels.length - 1 &&
              level.selected !== undefined &&
              addMenu(!canGrow)}
          </div>
        );
      })}
    </Tree>
  );
}
