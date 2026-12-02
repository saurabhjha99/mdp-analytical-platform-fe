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
import { PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled, useTheme } from '@apache-superset/core/theme';
import { Tag, Tooltip, Typography } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import {
  ModelTable,
  Relationship,
  RelationshipCheck,
  TableInfo,
} from './types';

export const CARD_WIDTH = 240;
export const HEADER_HEIGHT = 40;
export const ROW_HEIGHT = 26;

export interface ColumnRef {
  datasetId: number;
  column: string;
}

/** Problems a relationship check found, as one line (or null when fine). */
export function checkProblem(check?: RelationshipCheck): string | null {
  if (!check) return null;
  if (check.error) return check.error;
  const problems = [];
  if (check.unique === false) {
    problems.push(
      t('%s duplicate keys on the one side', check.duplicate_keys ?? 0),
    );
  }
  if (check.unmatched_rows) {
    problems.push(t('%s rows find no match', check.unmatched_rows));
  }
  if (check.missing_dates) {
    problems.push(t('%s dates are missing', check.missing_dates));
  }
  return problems.length ? problems.join(' · ') : null;
}

const Canvas = styled.div`
  ${({ theme }) => css`
    position: relative;
    background-color: ${theme.colorBgLayout};
    background-image: radial-gradient(
      ${theme.colorBorderSecondary} 1px,
      transparent 1px
    );
    background-size: 20px 20px;
    border-radius: ${theme.borderRadiusLG}px;
    touch-action: none;
  `}
`;

const Card = styled.div<{ fact: boolean }>`
  ${({ theme, fact }) => css`
    position: absolute;
    width: ${CARD_WIDTH}px;
    background: ${theme.colorBgContainer};
    border: ${fact ? 2 : 1}px solid
      ${fact ? theme.colorPrimary : theme.colorBorder};
    border-radius: ${theme.borderRadius}px;
    box-shadow: ${theme.boxShadowTertiary};
    user-select: none;
  `}
`;

const CardHeader = styled.div<{ fact: boolean }>`
  ${({ theme, fact }) => css`
    height: ${HEADER_HEIGHT}px;
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit}px;
    padding: 0 ${theme.sizeUnit * 2}px;
    background: ${fact ? theme.colorPrimaryBg : theme.colorFillQuaternary};
    border-bottom: 1px solid ${theme.colorBorderSecondary};
    cursor: grab;
    font-weight: ${theme.fontWeightStrong};
  `}
`;

const ColumnRow = styled.div`
  ${({ theme }) => css`
    height: ${ROW_HEIGHT}px;
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit}px;
    padding: 0 ${theme.sizeUnit * 2}px;
    font-size: ${theme.fontSizeSM}px;
    border-bottom: 1px solid ${theme.colorFillQuaternary};
    &:hover {
      background: ${theme.colorPrimaryBgHover};
    }
  `}
`;

const Handle = styled.span`
  ${({ theme }) => css`
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid ${theme.colorPrimary};
    background: ${theme.colorBgContainer};
    cursor: crosshair;
    flex: 0 0 auto;
  `}
`;

const IconButton = styled.button`
  ${({ theme }) => css`
    border: none;
    background: none;
    padding: 2px;
    cursor: pointer;
    color: ${theme.colorTextSecondary};
    display: inline-flex;
    &:hover {
      color: ${theme.colorPrimary};
    }
  `}
`;

interface ModelDiagramProps {
  tables: ModelTable[];
  infos: Record<number, TableInfo>;
  factId: number;
  /** The dataset marked as the date table, if any. */
  dateTableId?: number | null;
  relationships: Relationship[];
  checks: Record<string, RelationshipCheck>;
  selected: string | null;
  onMove: (datasetId: number, x: number, y: number) => void;
  onConnect: (from: ColumnRef, to: ColumnRef) => void;
  onSelect: (relationshipId: string) => void;
  onSetFact: (datasetId: number) => void;
  onRemove: (datasetId: number) => void;
}

/** Power BI's model view: tables as cards, relationships as lines. */
export function ModelDiagram({
  tables,
  infos,
  factId,
  dateTableId,
  relationships,
  checks,
  selected,
  onMove,
  onConnect,
  onSelect,
  onSetFact,
  onRemove,
}: ModelDiagramProps) {
  const theme = useTheme();
  const canvas = useRef<HTMLDivElement>(null);
  const [linking, setLinking] = useState<
    (ColumnRef & { x: number; y: number }) | null
  >(null);

  const position = Object.fromEntries(
    tables.map(table => [table.dataset_id, table]),
  );
  const columnIndex = (datasetId: number, column: string) =>
    infos[datasetId]?.columns.findIndex(c => c.name === column) ?? -1;
  const anchor = (datasetId: number, column: string, right: boolean) => {
    const table = position[datasetId];
    const index = Math.max(0, columnIndex(datasetId, column));
    return {
      x: table.x + (right ? CARD_WIDTH : 0),
      y: table.y + HEADER_HEIGHT + index * ROW_HEIGHT + ROW_HEIGHT / 2,
    };
  };
  // The canvas's box moves with scrolling, so this is in canvas coordinates.
  const local = (event: { clientX: number; clientY: number }) => {
    const box = canvas.current?.getBoundingClientRect();
    return {
      x: event.clientX - (box?.left ?? 0),
      y: event.clientY - (box?.top ?? 0),
    };
  };

  const startMove = (datasetId: number, event: ReactPointerEvent) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const table = position[datasetId];
    const start = local(event);
    const offset = { x: start.x - table.x, y: start.y - table.y };
    const move = (e: PointerEvent) => {
      const point = local(e);
      onMove(
        datasetId,
        Math.max(0, Math.round(point.x - offset.x)),
        Math.max(0, Math.round(point.y - offset.y)),
      );
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const startLink = (from: ColumnRef, event: ReactPointerEvent) => {
    event.stopPropagation();
    event.preventDefault();
    setLinking({ ...from, ...local(event) });
    const move = (e: PointerEvent) =>
      setLinking(current => current && { ...current, ...local(e) });
    const up = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setLinking(null);
      const target = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>('[data-model-column]');
      const datasetId = Number(target?.dataset.datasetId);
      const column = target?.dataset.modelColumn;
      if (target && column && datasetId && datasetId !== from.datasetId) {
        onConnect(from, { datasetId, column });
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const width = Math.max(
    1000,
    ...tables.map(table => table.x + CARD_WIDTH + 80),
  );
  const height = Math.max(
    520,
    ...tables.map(
      table =>
        table.y +
        HEADER_HEIGHT +
        (infos[table.dataset_id]?.columns.length ?? 0) * ROW_HEIGHT +
        60,
    ),
  );

  const lines = relationships
    .filter(rel => position[rel.from_dataset_id] && position[rel.to_dataset_id])
    .map(rel => {
      const fromLeft = position[rel.from_dataset_id].x;
      const toLeft = position[rel.to_dataset_id].x;
      const rightward = fromLeft <= toLeft;
      const a = anchor(rel.from_dataset_id, rel.from_column, rightward);
      const b = anchor(rel.to_dataset_id, rel.to_column, !rightward);
      const bend = rightward ? 60 : -60;
      const path = `M ${a.x} ${a.y} C ${a.x + bend} ${a.y}, ${b.x - bend} ${b.y}, ${b.x} ${b.y}`;
      const problem = checkProblem(checks[rel.id]);
      const color = !rel.active
        ? theme.colorTextQuaternary
        : problem
          ? theme.colorWarning
          : rel.id === selected
            ? theme.colorPrimary
            : theme.colorTextSecondary;
      return { rel, a, b, path, color, rightward, problem };
    });

  return (
    <Canvas ref={canvas} style={{ width, height }} data-test="model-diagram">
      <svg
        width={width}
        height={height}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        {lines.map(({ rel, a, b, path, color, rightward }) => (
          <g key={rel.id}>
            <path
              d={path}
              stroke="transparent"
              strokeWidth={14}
              fill="none"
              style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
              onClick={() => onSelect(rel.id)}
              data-test={`relationship-${rel.id}`}
            />
            <path
              d={path}
              stroke={color}
              strokeWidth={rel.id === selected ? 3 : 2}
              strokeDasharray={rel.active ? undefined : '6 4'}
              fill="none"
            />
            <text
              x={a.x + (rightward ? 8 : -16)}
              y={a.y - 6}
              fill={color}
              fontSize={14}
              fontWeight={700}
            >
              {rel.cardinality === 'one_to_one' ? '1' : '*'}
            </text>
            <text
              x={b.x + (rightward ? -14 : 8)}
              y={b.y - 6}
              fill={color}
              fontSize={14}
              fontWeight={700}
            >
              1
            </text>
          </g>
        ))}
        {linking && (
          <line
            x1={anchor(linking.datasetId, linking.column, true).x}
            y1={anchor(linking.datasetId, linking.column, true).y}
            x2={linking.x}
            y2={linking.y}
            stroke={theme.colorPrimary}
            strokeWidth={2}
            strokeDasharray="4 3"
          />
        )}
      </svg>
      {tables.map(table => {
        const info = infos[table.dataset_id];
        const fact = table.dataset_id === factId;
        return (
          <Card
            key={table.dataset_id}
            fact={fact}
            style={{ left: table.x, top: table.y }}
            data-test={`model-table-${info?.table_name ?? table.dataset_id}`}
          >
            <CardHeader
              fact={fact}
              onPointerDown={event => startMove(table.dataset_id, event)}
            >
              <Icons.TableOutlined iconSize="m" />
              <Typography.Text ellipsis style={{ flex: 1 }}>
                {info?.table_name ?? t('Loading…')}
              </Typography.Text>
              {table.dataset_id === dateTableId && (
                <Tag color="purple">{t('Date table')}</Tag>
              )}
              {fact ? (
                <Tag color="processing">{t('Fact')}</Tag>
              ) : (
                <Tooltip title={t('Make this the fact table')}>
                  <IconButton
                    type="button"
                    aria-label={t('Make %s the fact table', info?.table_name)}
                    onClick={() => onSetFact(table.dataset_id)}
                  >
                    <Icons.StarOutlined iconSize="m" />
                  </IconButton>
                </Tooltip>
              )}
              {!fact && (
                <Tooltip title={t('Remove from model')}>
                  <IconButton
                    type="button"
                    aria-label={t('Remove %s', info?.table_name)}
                    onClick={() => onRemove(table.dataset_id)}
                  >
                    <Icons.CloseOutlined iconSize="s" />
                  </IconButton>
                </Tooltip>
              )}
            </CardHeader>
            {info?.columns.map(column => (
              <ColumnRow
                key={column.name}
                data-model-column={column.name}
                data-dataset-id={table.dataset_id}
              >
                <Typography.Text
                  ellipsis
                  italic={column.calculated}
                  style={{ flex: 1, fontSize: 'inherit' }}
                >
                  {column.calculated ? `ƒ ${column.name}` : column.name}
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                  {(column.type ?? '').toLowerCase().slice(0, 10)}
                </Typography.Text>
                {!column.calculated && (
                  <Tooltip title={t('Drag to a column in another table')}>
                    <Handle
                      aria-label={t('Relate %s', column.name)}
                      onPointerDown={event =>
                        startLink(
                          { datasetId: table.dataset_id, column: column.name },
                          event,
                        )
                      }
                    />
                  </Tooltip>
                )}
              </ColumnRow>
            ))}
          </Card>
        );
      })}
    </Canvas>
  );
}
