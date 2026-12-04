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
import { ReactNode } from 'react';
import { t } from '@apache-superset/core/translation';
import { Select } from '@superset-ui/core/components';
import { suggestCategory } from '.';

interface Props {
  value?: string;
  onChange?: (value: string | undefined) => void;
  options: { value: string; label: string }[];
  ariaLabel: string;
  placeholder?: string;
  /** Allow typing a value not in the list (e.g. a d3 format). */
  allowNewOptions?: boolean;
  /** The column being edited (passed by the editor), to suggest a category. */
  item?: { column_name?: string };
  suggest?: boolean;
  /** The field's label, passed by the editor's Field wrapper. */
  label?: ReactNode;
}

/** A dropdown for one field property in the dataset editor. */
export default function FieldPropertySelect({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder,
  allowNewOptions,
  item,
  suggest,
  label,
}: Props) {
  const suggested =
    suggest && item?.column_name ? suggestCategory(item.column_name) : null;
  const hint = options.find(o => o.value === suggested)?.label;
  return (
    <div>
      {label}
      <Select
        ariaLabel={ariaLabel}
        placeholder={hint ? t('Suggested: %s', hint) : placeholder}
        value={value || undefined}
        options={
          value && !options.some(o => o.value === value)
            ? [...options, { value, label: value }]
            : options
        }
        allowClear
        allowNewOptions={allowNewOptions}
        showSearch
        sortComparator={() => 0}
        onChange={next => onChange?.(next ? String(next) : undefined)}
      />
    </div>
  );
}
