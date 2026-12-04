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
import { css, useTheme } from '@apache-superset/core/theme';
import { Button, Tag, Tooltip } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { canExpand, DrillLevel, DrillStep, nextLevel } from './drill';

interface Props {
  /** The level the chart shows now (after the steps). */
  level: DrillLevel;
  steps: DrillStep[];
  crumbs: string;
  drillMode: boolean;
  onDrillMode: (on: boolean) => void;
  onStep: (step: DrillStep) => void;
  onUp: () => void;
  onReset: () => void;
}

/** Power BI's drill buttons, for a chart showing a hierarchy level. */
export default function DrillControls({
  level,
  steps,
  crumbs,
  drillMode,
  onDrillMode,
  onStep,
  onUp,
  onReset,
}: Props) {
  const theme = useTheme();
  const next = nextLevel(level);
  const step = (kind: DrillStep['kind']) =>
    next &&
    onStep({
      kind,
      hierarchy: level.hierarchy.id,
      from: level.column,
      to: next,
    });
  const button = (
    label: string,
    icon: JSX.Element,
    onClick: () => void,
    disabled = false,
    active = false,
  ) => (
    <Tooltip title={label}>
      <Button
        buttonStyle={active ? 'primary' : 'link'}
        buttonSize="xsmall"
        aria-label={label}
        aria-pressed={active || undefined}
        disabled={disabled}
        icon={icon}
        onClick={onClick}
        css={css`
          padding: 0 ${theme.sizeUnit}px;
        `}
      />
    </Tooltip>
  );
  return (
    <span
      data-test="drill-controls"
      css={css`
        display: inline-flex;
        align-items: center;
        gap: ${theme.sizeUnit / 2}px;
      `}
    >
      {steps.length > 0 && (
        <Tooltip title={crumbs}>
          <Tag
            css={css`
              margin: 0;
              max-width: 140px;
              overflow: hidden;
              text-overflow: ellipsis;
            `}
          >
            {crumbs.split(' › ').pop()}
          </Tag>
        </Tooltip>
      )}
      {button(
        t('Drill up'),
        <Icons.UpOutlined iconSize="m" />,
        onUp,
        !steps.length,
      )}
      {button(
        drillMode
          ? t('Drill mode is on: click a value to drill into it')
          : t('Turn on drill mode'),
        <Icons.FallOutlined iconSize="m" />,
        () => onDrillMode(!drillMode),
        !next,
        drillMode,
      )}
      {button(
        t('Go to the next level'),
        <Icons.VerticalAlignBottomOutlined iconSize="m" />,
        () => step('next'),
        !next,
      )}
      {canExpand(level) &&
        button(
          t('Expand all down one level'),
          <Icons.ApartmentOutlined iconSize="m" />,
          () => step('expand'),
          !next,
        )}
      {steps.length > 0 &&
        button(
          t('Back to the top level'),
          <Icons.RollbackOutlined iconSize="m" />,
          onReset,
        )}
    </span>
  );
}
