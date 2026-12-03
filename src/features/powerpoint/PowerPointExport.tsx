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
import { useEffect, useState } from 'react';
import { shallowEqual, useSelector } from 'react-redux';
import { t } from '@apache-superset/core/translation';
import { useTheme } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import { Flex, Modal, Typography } from '@superset-ui/core/components';
import { Radio } from '@superset-ui/core/components/Radio';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import { ItemLabel, loadLabel } from 'src/features/sensitivityLabels/api';
import {
  capture,
  Shot,
  sleep,
  topTabs,
  visibleCharts,
  waitForCharts,
  withAllChartsLoaded,
} from './capture';
import { buildDeck } from './deck';

const EVENT = 'mdp:export-powerpoint';

interface Request {
  dashboardId: number;
  title: string;
}

/** Open the PowerPoint export for the dashboard on screen. */
export function openPowerPointExport(request: Request) {
  window.dispatchEvent(new CustomEvent<Request>(EVENT, { detail: request }));
}

type FilterState = {
  nativeFilters?: { filters?: Record<string, { name?: string }> };
  dataMask?: Record<string, { filterState?: { value?: unknown } }>;
};

/** "Segment: Retail, HNI" for each native filter that has a value. */
export function describeFilters(state: FilterState): string[] {
  const filters = state.nativeFilters?.filters ?? {};
  return Object.entries(state.dataMask ?? {}).flatMap(([id, mask]) => {
    const value = mask?.filterState?.value;
    const name = filters[id]?.name;
    if (!name || value === undefined || value === null) return [];
    const values = Array.isArray(value) ? value : [value];
    const text = values
      .filter(v => v !== null && v !== undefined && v !== '')
      .map(v => (typeof v === 'object' ? JSON.stringify(v) : String(v)))
      .join(', ');
    return text ? [`${name}: ${text}`] : [];
  });
}

function save(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

const fileName = (title: string) =>
  `${title.replace(/[^\w\- ]+/g, '').trim() || 'dashboard'} ${new Date()
    .toISOString()
    .slice(0, 10)}.pptx`;

/** Dialog for "Export to PowerPoint", mounted once on the dashboard page. */
export default function PowerPointExportHost() {
  const theme = useTheme();
  const { addSuccessToast, addDangerToast } = useToasts();
  const filterState = useSelector(
    (state: FilterState) => ({
      nativeFilters: state.nativeFilters,
      dataMask: state.dataMask,
    }),
    shallowEqual,
  );
  const [request, setRequest] = useState<Request | null>(null);
  const [layout, setLayout] = useState<'chart' | 'page'>('chart');
  const [scope, setScope] = useState<'tab' | 'all'>('tab');
  const [label, setLabel] = useState<ItemLabel | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  useEffect(() => {
    const listener = (event: Event) =>
      setRequest((event as CustomEvent<Request>).detail);
    window.addEventListener(EVENT, listener);
    return () => window.removeEventListener(EVENT, listener);
  }, []);

  useEffect(() => {
    if (!request) return;
    setProgress(null);
    loadLabel('dashboard', request.dashboardId)
      .then(setLabel)
      .catch(() => setLabel(null));
  }, [request]);

  if (!request) return null;
  // The dashboard's tabs sit above its grid, so search the whole page (a
  // dashboard page shows one dashboard).
  const root = document.querySelector<HTMLElement>('.dashboard')
    ? document.body
    : null;
  const tabs = root ? topTabs(root) : [];
  const blocked = label?.effective?.export === 'block_all';
  const background = theme.colorBgContainer;

  const shootCurrent = async (): Promise<Shot[]> => {
    if (!root) return [];
    await waitForCharts(root);
    if (layout === 'page') {
      // The dashboard's grid, as "Download as image" captures it.
      const grid = document.querySelector<HTMLElement>('.dashboard') ?? root;
      return [await capture(grid, '', background)];
    }
    const shots: Shot[] = [];
    const charts = visibleCharts(root);
    for (const [i, chart] of charts.entries()) {
      setProgress(t('Capturing chart %s of %s…', i + 1, charts.length));
      chart.element.scrollIntoView({ block: 'center' });
      await sleep(150);
      shots.push(await capture(chart.element, chart.title, background));
    }
    return shots;
  };

  const run = async () => {
    if (!root) return;
    const original = tabs.find(
      tab => tab.getAttribute('aria-selected') === 'true',
    );
    const { scrollY } = window;
    try {
      const sections = await withAllChartsLoaded(root, async () => {
        if (scope === 'tab' || tabs.length === 0) {
          const title = original?.textContent?.trim() || null;
          return [{ title, shots: await shootCurrent() }];
        }
        const all = [];
        for (const [i, tab] of tabs.entries()) {
          setProgress(t('Tab %s of %s…', i + 1, tabs.length));
          tab.click();
          await sleep(400);
          all.push({
            title: tab.textContent?.trim() || null,
            shots: await shootCurrent(),
          });
        }
        return all;
      });
      setProgress(t('Building the slides…'));
      const blob = await buildDeck({
        dashboard: request.title,
        url: window.location.href,
        exportedOn: new Date().toLocaleString(),
        filters: describeFilters(filterState),
        label: label?.effective
          ? { name: label.effective.name, color: label.effective.color }
          : null,
        sections,
      });
      save(blob, fileName(request.title));
      addSuccessToast(t('PowerPoint deck downloaded'));
      setRequest(null);
    } catch (e) {
      addDangerToast(
        t('The PowerPoint export failed: %s', (e as Error).message || e),
      );
    } finally {
      original?.click();
      window.scrollTo({ top: scrollY });
      setProgress(null);
    }
  };

  return (
    <Modal
      show
      onHide={() => !progress && setRequest(null)}
      title={t('Export to PowerPoint')}
      primaryButtonName={t('Export')}
      onHandledPrimaryAction={run}
      disablePrimaryButton={blocked || !!progress || !root}
      primaryButtonLoading={!!progress}
      width={520}
    >
      <Flex vertical gap="middle">
        <Typography.Text type="secondary">
          {t(
            'Slides show the charts as they are on screen, with the filters you have applied.',
          )}
        </Typography.Text>
        <Flex vertical gap="small">
          <Typography.Text strong>{t('Slides')}</Typography.Text>
          <Radio.GroupWrapper
            value={layout}
            onChange={event => setLayout(event.target.value)}
            options={[
              { value: 'chart', label: t('One chart per slide') },
              { value: 'page', label: t('The whole page on one slide') },
            ]}
          />
        </Flex>
        {tabs.length > 1 && (
          <Flex vertical gap="small">
            <Typography.Text strong>{t('Tabs')}</Typography.Text>
            <Radio.GroupWrapper
              value={scope}
              onChange={event => setScope(event.target.value)}
              options={[
                { value: 'tab', label: t('This tab') },
                { value: 'all', label: t('All %s tabs', tabs.length) },
              ]}
            />
          </Flex>
        )}
        {label?.effective && !blocked && (
          <Typography.Text type="secondary">
            {t('The deck is marked %s.', label.effective.name)}
          </Typography.Text>
        )}
        {blocked && (
          <Alert
            type="error"
            message={t(
              "Labelled %s: exporting images or PDFs isn't allowed.",
              label?.effective?.name,
            )}
          />
        )}
        {progress && <Typography.Text>{progress}</Typography.Text>}
      </Flex>
    </Modal>
  );
}
