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
import { useCallback, useMemo } from 'react';
import { useHistory, useLocation } from 'react-router-dom';

/** URL parameter listing hidden chart ids; permalinks (and so bookmarks) keep it. */
export const HIDDEN_PARAM = 'mdp_hidden';

export const parseHidden = (search: string): Set<number> =>
  new Set(
    (new URLSearchParams(search).get(HIDDEN_PARAM) ?? '')
      .split(',')
      .map(Number)
      .filter(id => Number.isInteger(id) && id > 0),
  );

/** Charts hidden on this dashboard (Power BI's selection pane), from the URL. */
export function useHiddenCharts() {
  const location = useLocation();
  const history = useHistory();
  const hidden = useMemo(() => parseHidden(location.search), [location.search]);
  const setHidden = useCallback(
    (ids: Set<number>) => {
      const params = new URLSearchParams(location.search);
      if (ids.size)
        params.set(HIDDEN_PARAM, [...ids].sort((a, b) => a - b).join(','));
      else params.delete(HIDDEN_PARAM);
      const search = params.toString();
      history.replace({ ...location, search: search ? `?${search}` : '' });
    },
    [history, location],
  );
  return { hidden, setHidden };
}
