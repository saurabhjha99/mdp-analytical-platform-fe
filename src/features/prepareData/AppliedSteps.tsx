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
import {
  Dropdown,
  Flex,
  Switch,
  Tooltip,
  Typography,
  Button,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { STEP_GROUPS, STEPS, stepInfo, summarize } from './steps';
import { Step, StepType } from './types';

const Item = styled.div<{ selected: boolean; disabled?: boolean }>`
  ${({ theme, selected, disabled }) => css`
    padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 3}px;
    border-radius: ${theme.borderRadius}px;
    border: 1px solid
      ${selected ? theme.colorPrimaryBorder : theme.colorBorderSecondary};
    background: ${selected ? theme.colorPrimaryBg : theme.colorBgContainer};
    cursor: pointer;
    opacity: ${disabled ? 0.55 : 1};
  `}
`;

/** The step's title, as a plain button so it can be reached by keyboard. */
const SelectButton = styled.button`
  all: unset;
  cursor: pointer;
  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colorPrimary};
  }
`;

export interface AppliedStepsProps {
  sourceLabel: string;
  steps: Step[];
  /** Names of datasets that merge and append steps read. */
  datasetNames?: Record<number, string>;
  /** Steps shown in the preview: 0 is the source, n is after step n. */
  selected: number;
  /** The step whose preview failed, if any (1-based). */
  failing?: number | null;
  onSelect: (upto: number) => void;
  onAdd: (type: StepType) => void;
  onEdit: (index: number) => void;
  onToggle: (index: number) => void;
  onMove: (index: number, by: -1 | 1) => void;
  onDelete: (index: number) => void;
}

export function AppliedSteps({
  sourceLabel,
  steps,
  datasetNames = {},
  selected,
  failing,
  onSelect,
  onAdd,
  onEdit,
  onToggle,
  onMove,
  onDelete,
}: AppliedStepsProps) {
  const menu = {
    items: STEP_GROUPS.map(group => ({
      key: group,
      type: 'group' as const,
      label: group,
      children: STEPS.filter(step => step.group === group).map(step => ({
        key: step.type,
        label: step.label,
      })),
    })),
    onClick: ({ key }: { key: string }) => onAdd(key as StepType),
  };
  return (
    <Flex vertical gap="small">
      <Flex justify="space-between" align="center">
        <Typography.Title level={5} style={{ margin: 0 }}>
          {t('Applied steps')}
        </Typography.Title>
        <Dropdown menu={menu} trigger={['click']}>
          <Button
            buttonStyle="primary"
            buttonSize="small"
            icon={<Icons.PlusOutlined iconSize="s" />}
            data-test="add-step"
          >
            {t('Add step')}
          </Button>
        </Dropdown>
      </Flex>
      <Item selected={selected === 0} onClick={() => onSelect(0)}>
        <SelectButton type="button" onClick={() => onSelect(0)}>
          <Typography.Text strong>{t('Source')}</Typography.Text>
        </SelectButton>
        <div>
          <Typography.Text type="secondary">{sourceLabel}</Typography.Text>
        </div>
      </Item>
      {steps.map((step, index) => {
        const info = stepInfo(step.type);
        const number = index + 1;
        const enabled = step.enabled !== false;
        return (
          <Item
            key={index}
            selected={selected === number}
            disabled={!enabled}
            onClick={() => onSelect(number)}
            data-test="applied-step"
          >
            <Flex justify="space-between" align="center" gap="small">
              <SelectButton
                type="button"
                aria-label={t('Step %s: %s', number, info.label)}
                onClick={() => onSelect(number)}
              >
                <Typography.Text
                  strong
                  type={failing === number ? 'danger' : undefined}
                >
                  {number}. {info.label}
                </Typography.Text>
              </SelectButton>
              <Tooltip title={enabled ? t('Turn off') : t('Turn on')}>
                <Switch
                  size="small"
                  checked={enabled}
                  aria-label={t('Step %s on', number)}
                  onClick={(_, event) => event.stopPropagation()}
                  onChange={() => onToggle(index)}
                />
              </Tooltip>
            </Flex>
            <Flex justify="space-between" align="center" gap="small">
              <Typography.Text type="secondary" ellipsis>
                {summarize(step, datasetNames)}
              </Typography.Text>
              <Flex
                gap={2}
                align="center"
                flex="0 0 auto"
                onClick={event => event.stopPropagation()}
              >
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  icon={<Icons.UpOutlined iconSize="s" />}
                  aria-label={t('Move step %s up', number)}
                  disabled={index === 0}
                  onClick={() => onMove(index, -1)}
                />
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  icon={<Icons.DownOutlined iconSize="s" />}
                  aria-label={t('Move step %s down', number)}
                  disabled={index === steps.length - 1}
                  onClick={() => onMove(index, 1)}
                />
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  icon={<Icons.EditOutlined iconSize="s" />}
                  aria-label={t('Edit step %s', number)}
                  onClick={() => onEdit(index)}
                />
                <Button
                  buttonStyle="link"
                  buttonSize="xsmall"
                  icon={<Icons.DeleteOutlined iconSize="s" />}
                  aria-label={t('Delete step %s', number)}
                  onClick={() => onDelete(index)}
                />
              </Flex>
            </Flex>
            {step.note && (
              <div>
                <Typography.Text type="secondary" italic>
                  {step.note}
                </Typography.Text>
              </div>
            )}
          </Item>
        );
      })}
    </Flex>
  );
}
