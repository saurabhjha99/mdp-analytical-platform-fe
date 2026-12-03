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
 * Capturing a dashboard as it is on screen, for the PowerPoint export (of01).
 *
 * Production builds strip data-test attributes, so charts and tabs are found
 * by their class names and ARIA roles.
 */
import domToImage from 'dom-to-image-more';
import { filterCssVariables } from 'src/utils/downloadAsImage';
import {
  forceLoadAllCharts,
  restoreVirtualization,
} from 'src/utils/downloadUtils';

export interface Shot {
  title: string;
  image: string; // PNG data URL
  width: number;
  height: number;
}

const CHART_ID = /^dashboard-chart-id-(\d+)$/;
const SCALE = 2;

export const sleep = (ms: number) =>
  new Promise<void>(resolve => {
    setTimeout(resolve, ms);
  });

/** The charts shown in the current tab, in page order. */
export function visibleCharts(
  root: ParentNode,
): { id: number; title: string; element: HTMLElement }[] {
  return [
    ...root.querySelectorAll<HTMLElement>('[class*="dashboard-chart-id-"]'),
  ]
    .filter(element => element.offsetParent !== null)
    .map(element => {
      const idClass = [...element.classList].find(c => CHART_ID.test(c)) ?? '';
      return {
        id: Number(CHART_ID.exec(idClass)?.[1] ?? 0),
        title:
          element.querySelector('.header-title')?.textContent?.trim() || '',
        element,
      };
    });
}

/** The dashboard's top-level tabs (not tabs nested inside a tab). */
export function topTabs(root: ParentNode): HTMLElement[] {
  const tabs = root.querySelector('.dashboard-component-tabs');
  if (!tabs) return [];
  return [...tabs.querySelectorAll<HTMLElement>('[role="tab"]')].filter(
    tab => tab.closest('.dashboard-component-tabs') === tabs,
  );
}

/** Wait until the visible charts have stopped loading and animating. */
export async function waitForCharts(root: ParentNode, maxMs = 20000) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const charts = visibleCharts(root);
    const loading = charts.some(c => c.element.querySelector('.loading'));
    if (!loading) break;
    await sleep(250);
  }
  // ECharts animates for about a second after the data arrives.
  await sleep(1500);
}

const keep = (node: Node) => {
  const { className } = node as Element;
  return typeof className === 'string'
    ? !className.includes('header-controls') &&
        !className.includes('mapboxgl-control-container') &&
        !className.includes('ant-dropdown-trigger')
    : true;
};

function size(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () =>
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = reject;
    image.src = dataUrl;
  });
}

/** One element as a PNG, at twice the screen resolution. */
export async function capture(
  element: HTMLElement,
  title: string,
  background: string,
): Promise<Shot> {
  await document.fonts.ready;
  const image: string = await domToImage.toPng(element, {
    bgcolor: background,
    filter: keep,
    filterStyles: filterCssVariables,
    scale: SCALE,
    cacheBust: true,
  });
  return { title, image, ...(await size(image)) };
}

/** Make charts below the fold render, run `work`, then put things back. */
export async function withAllChartsLoaded<T>(
  root: HTMLElement,
  work: () => Promise<T>,
): Promise<T> {
  const forced = await forceLoadAllCharts(root);
  try {
    return await work();
  } finally {
    if (forced) restoreVirtualization();
  }
}
