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
import { ReactNode, useEffect, useRef, useState } from 'react';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Popover } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import ControlHeader from 'src/explore/components/ControlHeader';
import {
  CloseButton,
  FormatterContainer,
} from '../ConditionalFormattingControl/ConditionalFormattingControl';
import {
  AddControlLabel,
  CaretContainer,
  Label,
  OptionControlContainer,
} from '../OptionControls';

const RulesContainer = styled.div`
  ${({ theme }) => css`
    padding: ${theme.sizeUnit}px;
    border: solid 1px ${theme.colorBorder};
    border-radius: ${theme.borderRadius}px;
  `}
`;

export interface ColumnChoice {
  value: string;
  label: string;
}

export interface RuleFormProps<R> {
  rule?: R;
  columns: ColumnChoice[];
  /** One rule when editing; one or more when adding. */
  onSave: (rules: R[]) => void;
}

interface Props<R> {
  value?: R[];
  onChange?: (value: R[]) => void;
  columns?: ColumnChoice[];
  describe: (rule: R) => ReactNode;
  addLabel: string;
  Form: (props: RuleFormProps<R>) => JSX.Element;
  [key: string]: unknown;
}

function RulePopover<R>({
  title,
  rule,
  columns,
  Form,
  onSave,
  children,
}: {
  title: string;
  rule?: R;
  columns: ColumnChoice[];
  Form: Props<R>['Form'];
  onSave: (rules: R[]) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      title={title}
      open={open}
      onOpenChange={setOpen}
      trigger={['click']}
      destroyOnHidden
      overlayStyle={{ width: '420px' }}
      content={
        <Form
          rule={rule}
          columns={columns}
          onSave={rules => {
            setOpen(false);
            onSave(rules);
          }}
        />
      }
    >
      {children}
    </Popover>
  );
}

/** A list of rules, each edited in a popover (va04's icons and links). */
export default function RuleListControl<R>({
  value,
  onChange,
  columns = [],
  describe,
  addLabel,
  Form,
  ...props
}: Props<R>) {
  const [rules, setRules] = useState<R[]>(value ?? []);
  // Only report once changed, so an untouched chart doesn't look edited.
  const initial = useRef(rules);
  useEffect(() => {
    if (onChange && rules !== initial.current) onChange(rules);
  }, [rules, onChange]);

  return (
    <div>
      <ControlHeader {...props} />
      <RulesContainer>
        {rules.map((rule, index) => (
          <FormatterContainer key={index}>
            <CloseButton
              aria-label={t('Remove')}
              onClick={() =>
                setRules(current => current.filter((_, i) => i !== index))
              }
            >
              <Icons.CloseOutlined iconSize="m" />
            </CloseButton>
            <RulePopover
              title={t('Edit rule')}
              rule={rule}
              columns={columns}
              Form={Form}
              onSave={([edited]) =>
                setRules(current =>
                  current.map((r, i) => (i === index ? edited : r)),
                )
              }
            >
              <OptionControlContainer withCaret>
                <Label>{describe(rule)}</Label>
                <CaretContainer>
                  <Icons.RightOutlined iconSize="m" />
                </CaretContainer>
              </OptionControlContainer>
            </RulePopover>
          </FormatterContainer>
        ))}
        <RulePopover
          title={addLabel}
          columns={columns}
          Form={Form}
          onSave={added => setRules(current => [...current, ...added])}
        >
          <AddControlLabel>
            <Icons.PlusOutlined
              iconSize="m"
              css={theme => ({
                margin: `auto ${theme.sizeUnit}px auto 0`,
                verticalAlign: 'baseline',
              })}
            />
            {addLabel}
          </AddControlLabel>
        </RulePopover>
      </RulesContainer>
    </div>
  );
}
