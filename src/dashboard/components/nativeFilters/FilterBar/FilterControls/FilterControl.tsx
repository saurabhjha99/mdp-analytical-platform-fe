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
import { memo, useContext, useMemo, useState } from 'react';
import {
  createHtmlPortalNode,
  InPortal,
  OutPortal,
} from 'react-reverse-portal';
import { useSelector } from 'react-redux';
import { FilterBarOrientation, RootState } from 'src/dashboard/types';
import { Tooltip } from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { isChartCustomization } from '@superset-ui/core';
import { ChartCustomizationPlugins } from 'src/constants';
import { t } from '@apache-superset/core/translation';
import { checkIsMissingRequiredValue } from '../utils';
import FilterValue from './FilterValue';
import { FilterCard } from '../../FilterCard';
import { FilterBarScrollContext } from '../Vertical';
import { FilterControlProps } from './types';
import { FilterCardPlacement } from '../../FilterCard/types';
import { isFilterWithoutScope, useIsFilterInScope } from '../../state';
import {
  FilterStyledIcon,
  FilterControlTitleGroup,
  RequiredFieldIndicator,
  DescriptionToolTip,
  OutOfScopeFilterToolTip,
  DeckglLayerVisibilityTooltip,
  useFilterControlDisplay,
} from './FilterControlShared';
import GroupByFilterCard from './GroupByFilterCard';
import { isHiddenFromViewers, isLockedForViewers } from '../../viewerSettings';

const FilterControl = ({
  dataMaskSelected,
  filter,
  icon,
  onFilterSelectionChange,
  inView,
  showOverflow,
  parentRef,
  orientation = FilterBarOrientation.Vertical,
  overflow = false,
  clearAllTrigger,
  onClearAllComplete,
  cascadeClearTrigger,
  onCascadeClearComplete,
}: FilterControlProps) => {
  const portalNode = useMemo(() => createHtmlPortalNode(), []);
  const [isFilterActive, setIsFilterActive] = useState(false);

  const { name = '<undefined>' } = filter;

  const isFilterInScope = useIsFilterInScope();
  const isMissingRequiredValue =
    isFilterInScope(filter) &&
    checkIsMissingRequiredValue(filter, filter.dataMask?.filterState);
  const validateStatus = isMissingRequiredValue ? 'error' : undefined;
  const isRequired = !!filter.controlValues?.enableEmptyFilter;
  const inverseSelection = !!filter.controlValues?.inverseSelection;
  const isOutOfScope = isFilterWithoutScope(filter);
  // va07: viewers can't change a locked filter; editors see how it's set.
  const canEditDashboard = useSelector<RootState, boolean>(
    state => !!state.dashboardInfo?.dash_edit_perm,
  );
  const isLocked = isLockedForViewers(filter);
  const isLockedForMe = isLocked && !canEditDashboard;
  const isHiddenForViewers = isHiddenFromViewers(filter);

  const {
    FilterControlContainer,
    FormItem,
    FilterControlTitleBox,
    FilterControlTitle,
  } = useFilterControlDisplay(orientation, overflow, inverseSelection);

  const label = useMemo(
    () => (
      <FilterControlTitleBox>
        <FilterControlTitleGroup data-test="filter-control-title-group">
          <FilterControlTitle
            id={`filter-name-${filter.id}`}
            data-test="filter-control-name"
          >
            {name}
          </FilterControlTitle>
          {isRequired && <RequiredFieldIndicator />}
          {isOutOfScope && <OutOfScopeFilterToolTip />}
          {isLocked && (
            <Tooltip
              title={
                isLockedForMe
                  ? t('Set by the dashboard’s editors')
                  : t('Locked for viewers')
              }
            >
              <Icons.LockOutlined
                iconSize="s"
                aria-label={
                  isLockedForMe ? t('Locked') : t('Locked for viewers')
                }
                data-test="filter-locked"
              />
            </Tooltip>
          )}
          {canEditDashboard && isHiddenForViewers && (
            <Tooltip title={t('Hidden from viewers')}>
              <Icons.EyeInvisibleOutlined
                iconSize="s"
                aria-label={t('Hidden from viewers')}
                data-test="filter-hidden"
              />
            </Tooltip>
          )}
        </FilterControlTitleGroup>
        {filter.filterType === 'filter_select' &&
          filter.controlValues?.multiSelect && (
            <DescriptionToolTip
              description={t(
                'When typing or pasting filter values, commas will separate values into multiple entries. To include a comma within a value, wrap it in double quotes: "San Francisco, CA"',
              )}
            />
          )}
        {filter.description?.trim() && (
          <DescriptionToolTip description={filter.description} />
        )}
        {filter.filterType ===
          ChartCustomizationPlugins.DeckglLayerVisibility && (
          <DeckglLayerVisibilityTooltip />
        )}
        <FilterStyledIcon data-test="filter-icon">{icon}</FilterStyledIcon>
      </FilterControlTitleBox>
    ),
    [
      FilterControlTitleBox,
      FilterControlTitle,
      name,
      isRequired,
      filter.description,
      filter.filterType,
      filter.controlValues?.multiSelect,
      icon,
      isOutOfScope,
      isLocked,
      isLockedForMe,
      isHiddenForViewers,
      canEditDashboard,
    ],
  );

  const isScrolling = useContext(FilterBarScrollContext);
  const filterCardPlacement = useMemo(() => {
    if (orientation === FilterBarOrientation.Horizontal) {
      if (overflow) {
        return FilterCardPlacement.Left;
      }
      return FilterCardPlacement.Bottom;
    }
    return FilterCardPlacement.Right;
  }, [orientation, overflow]);

  if (
    isChartCustomization(filter) &&
    filter.filterType === 'chart_customization_dynamic_groupby'
  ) {
    return (
      <GroupByFilterCard
        customizationItem={filter}
        orientation={
          orientation === FilterBarOrientation.Horizontal
            ? 'horizontal'
            : 'vertical'
        }
        dataMaskSelected={dataMaskSelected}
        onFilterSelectionChange={onFilterSelectionChange}
      />
    );
  }

  return (
    <>
      <InPortal node={portalNode}>
        <FilterValue
          dataMaskSelected={dataMaskSelected}
          filter={filter}
          showOverflow={showOverflow}
          onFilterSelectionChange={onFilterSelectionChange}
          inView={inView}
          parentRef={parentRef}
          setFilterActive={setIsFilterActive}
          orientation={orientation}
          overflow={overflow}
          validateStatus={validateStatus}
          clearAllTrigger={clearAllTrigger}
          onClearAllComplete={onClearAllComplete}
          cascadeClearTrigger={cascadeClearTrigger}
          onCascadeClearComplete={onCascadeClearComplete}
        />
      </InPortal>
      <FilterControlContainer
        layout={
          orientation === FilterBarOrientation.Horizontal && !overflow
            ? 'horizontal'
            : 'vertical'
        }
      >
        <FilterCard
          filter={filter}
          isVisible={!isFilterActive && !isScrolling}
          placement={filterCardPlacement}
        >
          <div>
            <FormItem
              label={label}
              htmlFor={filter.id}
              required={filter?.controlValues?.enableEmptyFilter}
              validateStatus={validateStatus}
            >
              {isLockedForMe ? (
                // Disables every input inside, and the pointer: viewers see
                // the editors' value without changing it.
                <div style={{ cursor: 'not-allowed' }}>
                  <fieldset
                    disabled
                    data-test="filter-locked-value"
                    style={{
                      border: 0,
                      margin: 0,
                      padding: 0,
                      minWidth: 0,
                      opacity: 0.65,
                      pointerEvents: 'none',
                    }}
                  >
                    <OutPortal node={portalNode} />
                  </fieldset>
                </div>
              ) : (
                <OutPortal node={portalNode} />
              )}
            </FormItem>
          </div>
        </FilterCard>
      </FilterControlContainer>
    </>
  );
};

export default memo(FilterControl);
