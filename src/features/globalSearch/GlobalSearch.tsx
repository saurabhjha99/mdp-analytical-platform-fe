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
import {
  KeyboardEvent,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getChartMetadataRegistry } from '@superset-ui/core';
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import {
  Input,
  Loading,
  Modal,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { navigateTo } from 'src/utils/navigationUtils';
import {
  flatten,
  Hit,
  Kind,
  kindLabel,
  MIN_LENGTH,
  Results,
  search,
  step,
} from './api';

const Trigger = styled.button`
  ${({ theme }) => css`
    display: inline-flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
    height: ${theme.sizeUnit * 8}px;
    min-width: ${theme.sizeUnit * 50}px;
    margin-right: ${theme.sizeUnit * 2}px;
    padding: 0 ${theme.sizeUnit * 2}px;
    border: 1px solid ${theme.colorBorder};
    border-radius: ${theme.borderRadius}px;
    background: ${theme.colorBgContainer};
    color: ${theme.colorTextTertiary};
    cursor: pointer;
    &:hover {
      border-color: ${theme.colorPrimary};
    }
    kbd {
      margin-left: auto;
      font-family: inherit;
      font-size: ${theme.fontSizeSM}px;
      color: ${theme.colorTextTertiary};
    }
  `}
`;

const List = styled.div`
  ${({ theme }) => css`
    max-height: 60vh;
    overflow-y: auto;
    margin-top: ${theme.sizeUnit * 3}px;
    .search-group {
      padding: ${theme.sizeUnit * 2}px ${theme.sizeUnit * 2}px
        ${theme.sizeUnit}px;
      font-size: ${theme.fontSizeSM}px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: ${theme.colorTextSecondary};
    }
  `}
`;

const Row = styled.div<{ highlighted: boolean }>`
  ${({ theme, highlighted }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 3}px;
    padding: ${theme.sizeUnit * 2}px;
    border-radius: ${theme.borderRadius}px;
    cursor: pointer;
    background: ${highlighted ? theme.colorPrimaryBg : 'transparent'};
    .search-title {
      color: ${theme.colorText};
    }
    .search-subtitle {
      margin-left: auto;
      color: ${theme.colorTextTertiary};
      font-size: ${theme.fontSizeSM}px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 45%;
    }
  `}
`;

const ICONS: Record<string, ReactNode> = {
  dashboard: <Icons.DashboardOutlined iconSize="m" />,
  chart: <Icons.BarChartOutlined iconSize="m" />,
  dataset: <Icons.TableOutlined iconSize="m" />,
  column: <Icons.FieldNumberOutlined iconSize="m" />,
  measure: <Icons.FunctionOutlined iconSize="m" />,
  workspace: <Icons.FolderOutlined iconSize="m" />,
  app: <Icons.AppstoreOutlined iconSize="m" />,
};

/** A chart's type by its display name ("Bar Chart"), not its key. */
const subtitle = (hit: Hit) =>
  hit.type === 'chart' && hit.subtitle
    ? (getChartMetadataRegistry().get(hit.subtitle)?.name ?? hit.subtitle)
    : hit.subtitle;

const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform);

/** Search box in the top bar: dashboards, charts, datasets, fields, apps. */
export default function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [results, setResults] = useState<Results>({});
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(0);
  const latest = useRef('');

  // Ctrl+K / Cmd+K opens the search from anywhere.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const query = text.trim();
    latest.current = query;
    if (query.length < MIN_LENGTH) {
      setResults({});
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      search(query)
        .then(found => {
          if (latest.current !== query) return; // a newer search is running
          setResults(found);
          setFailed(false);
          setSelected(0);
        })
        .catch(() => latest.current === query && setFailed(true))
        .finally(() => latest.current === query && setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [text]);

  const rows = useMemo(() => flatten(results), [results]);

  const go = (hit: Hit) => {
    setOpen(false);
    navigateTo(hit.url, { assign: true });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected(s =>
        step(s, event.key === 'ArrowDown' ? 1 : -1, rows.length),
      );
    } else if (event.key === 'Enter' && rows[selected]) {
      event.preventDefault();
      go(rows[selected].hit);
    }
  };

  const query = text.trim();
  let body: ReactNode = null;
  if (query.length < MIN_LENGTH) {
    body = (
      <Typography.Text type="secondary">
        {t(
          'Dashboards, charts, datasets, fields, workspaces and apps you can open.',
        )}
      </Typography.Text>
    );
  } else if (failed) {
    body = (
      <Typography.Text type="danger">
        {t('Search failed. Try again.')}
      </Typography.Text>
    );
  } else if (loading && !rows.length) {
    body = <Loading position="inline-centered" />;
  } else if (!rows.length) {
    body = (
      <Typography.Text type="secondary">
        {t('Nothing you can open matches "%s".', query)}
      </Typography.Text>
    );
  } else {
    let lastKind: Kind | null = null;
    body = (
      <List
        role="listbox"
        aria-label={t('Search results')}
        data-test="global-search-results"
      >
        {rows.map(({ kind, hit }, index) => {
          const header =
            kind !== lastKind ? (
              <div className="search-group" key={`g-${kind}`}>
                {kindLabel(kind)}
              </div>
            ) : null;
          lastKind = kind;
          return [
            header,
            <Row
              key={`${kind}-${hit.id}`}
              role="option"
              aria-selected={index === selected}
              highlighted={index === selected}
              onMouseEnter={() => setSelected(index)}
              onClick={() => go(hit)}
            >
              {ICONS[hit.type] ?? <Icons.SearchOutlined iconSize="m" />}
              <span className="search-title">{hit.title}</span>
              {hit.subtitle && (
                <span className="search-subtitle">{subtitle(hit)}</span>
              )}
            </Row>,
          ];
        })}
      </List>
    );
  }

  return (
    <>
      <Trigger
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('Search')}
        data-test="global-search-trigger"
      >
        <Icons.SearchOutlined iconSize="m" />
        {t('Search')}
        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </Trigger>
      <Modal
        show={open}
        onHide={() => setOpen(false)}
        title={t('Search')}
        hideFooter
        width={640}
        destroyOnHidden
      >
        <Input
          autoFocus
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t('Search dashboards, charts, datasets, fields…')}
          aria-label={t('Search everything')}
          prefix={<Icons.SearchOutlined iconSize="m" />}
          allowClear
          data-test="global-search-input"
        />
        {body}
      </Modal>
    </>
  );
}
