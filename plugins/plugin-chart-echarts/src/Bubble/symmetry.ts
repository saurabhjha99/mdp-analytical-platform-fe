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
/**
 * Symmetry shading (va06), as in Power BI's scatter analytics: the areas
 * above and below the line y = x, so points where y beats x stand apart.
 */
import type { CustomSeriesOption, CustomSeriesRenderItem } from 'echarts';

export function symmetryRange(
  points: [unknown, unknown][],
  log: boolean,
): [number, number] | null {
  const values = points
    .flat()
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (values.length < 2) return null;
  if (log && values.some(v => v <= 0)) return null;
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? null : [low, high];
}

export function symmetryShading(
  [low, high]: [number, number],
  colors: { above: string; below: string; line: string },
): CustomSeriesOption {
  const renderItem: CustomSeriesRenderItem = (_params, api) => {
    const at = (x: number, y: number) => api.coord([x, y]);
    const triangle = (pts: number[][], fill: string) => ({
      type: 'polygon' as const,
      shape: { points: pts },
      style: { fill },
      silent: true,
    });
    return {
      type: 'group',
      children: [
        triangle([at(low, low), at(low, high), at(high, high)], colors.above),
        triangle([at(low, low), at(high, low), at(high, high)], colors.below),
        {
          type: 'line',
          shape: {
            x1: at(low, low)[0],
            y1: at(low, low)[1],
            x2: at(high, high)[0],
            y2: at(high, high)[1],
          },
          style: { stroke: colors.line, lineDash: [4, 4], lineWidth: 1 },
          silent: true,
        },
      ],
    };
  };
  return {
    type: 'custom',
    id: 'symmetry_shading',
    name: 'symmetry_shading',
    renderItem,
    data: [
      [low, low],
      [high, high],
    ],
    encode: { x: 0, y: 1 },
    silent: true,
    z: -1,
    tooltip: { show: false },
  };
}
