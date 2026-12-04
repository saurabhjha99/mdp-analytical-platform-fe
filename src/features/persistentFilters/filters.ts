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
import isEqual from 'lodash/isEqual';
import {
  DataMask,
  DataMaskStateWithId,
  Filter,
  Filters,
  isNativeFilter,
} from '@superset-ui/core';

/** The dashboard's native filters (not dividers or chart customizations). */
export const nativeFilters = (filters: Filters): Filter[] =>
  Object.values(filters).filter((item): item is Filter =>
    isNativeFilter(item as Filter),
  );

/** The part of the data mask a person's saved filters keep. */
export const keptMask = (
  dataMask: DataMaskStateWithId,
  filters: Filters,
): DataMaskStateWithId =>
  Object.fromEntries(
    nativeFilters(filters)
      .filter(filter => dataMask[filter.id])
      .map(filter => [
        filter.id,
        {
          id: filter.id,
          filterState: dataMask[filter.id].filterState ?? {},
          extraFormData: dataMask[filter.id].extraFormData ?? {},
        },
      ]),
  );

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  (Array.isArray(value) && value.every(item => item === null));

const sameValue = (a: unknown, b: unknown) =>
  (isEmpty(a) && isEmpty(b)) || isEqual(a, b);

/** Whether every filter shows the value its author set as the default. */
export const showsDefaults = (
  dataMask: DataMaskStateWithId,
  filters: Filters,
): boolean =>
  nativeFilters(filters).every(filter =>
    sameValue(
      dataMask[filter.id]?.filterState?.value,
      filter.defaultDataMask?.filterState?.value,
    ),
  );

/** Each filter's default data mask, to put the filters back as authored. */
export const defaultMasks = (filters: Filters): [string, DataMask][] =>
  nativeFilters(filters).map(filter => [
    filter.id,
    {
      filterState: {},
      extraFormData: {},
      ownState: {},
      ...filter.defaultDataMask,
    },
  ]);

/** Cross-filters set from charts (chart ids), which a reset clears too. */
export const crossFilterIds = (dataMask: DataMaskStateWithId): string[] =>
  Object.entries(dataMask)
    .filter(
      ([id, mask]) =>
        /^\d+$/.test(id) && Object.keys(mask?.extraFormData ?? {}).length > 0,
    )
    .map(([id]) => id);
