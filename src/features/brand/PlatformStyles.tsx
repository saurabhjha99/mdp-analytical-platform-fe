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
import { css, Global, keyframes, useTheme } from '@emotion/react';
import type { SupersetTheme } from '@apache-superset/core/theme';

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
`;

/** A shadow in the theme's text colour, so it reads in light and dark. */
const shade = (theme: SupersetTheme, alpha: number) =>
  `color-mix(in srgb, ${theme.colorText} ${Math.round(alpha * 100)}%, transparent)`;

/**
 * The platform's interaction layer: depth, motion and focus that make every
 * screen feel alive. Only theme tokens are used, so it follows the palette,
 * dark mode and a primary colour set in the Admin console.
 */
export default function PlatformStyles() {
  const theme = useTheme() as SupersetTheme;
  const primarySoft = `color-mix(in srgb, ${theme.colorPrimary} 14%, transparent)`;
  return (
    <Global
      styles={css`
        ::selection {
          background: ${primarySoft};
        }

        :focus-visible {
          outline: 2px solid ${theme.colorPrimary};
          outline-offset: 2px;
        }

        * {
          scrollbar-width: thin;
          scrollbar-color: ${theme.colorBorder} transparent;
        }
        *::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        *::-webkit-scrollbar-thumb {
          border-radius: 999px;
          background: ${theme.colorBorder};
        }
        *::-webkit-scrollbar-thumb:hover {
          background: ${theme.colorTextQuaternary};
        }

        body,
        .ant-layout {
          background: ${theme.colorBgLayout};
        }

        /* Navigation: a frosted bar with a clear, animated selection. */
        nav.top {
          background: color-mix(
            in srgb,
            ${theme.colorBgContainer} 86%,
            transparent
          );
          backdrop-filter: saturate(160%) blur(10px);
          border-bottom: 1px solid ${theme.colorBorderSecondary};
          box-shadow: 0 1px 12px ${shade(theme, 0.04)};
        }
        .main-nav.ant-menu-horizontal > .ant-menu-item,
        .main-nav.ant-menu-horizontal > .ant-menu-submenu {
          transition: color 200ms;
        }
        .main-nav.ant-menu-horizontal > .ant-menu-item::after,
        .main-nav.ant-menu-horizontal > .ant-menu-submenu::after {
          border-bottom-width: 3px !important;
          border-radius: 3px 3px 0 0;
          transition:
            border-color 200ms,
            inset 200ms !important;
        }

        /* Buttons: a gentle lift and the brand gradient on primary actions. */
        .ant-btn {
          transition:
            transform 160ms ease,
            box-shadow 160ms ease,
            background-color 160ms ease,
            border-color 160ms ease,
            color 160ms ease !important;
        }
        .ant-btn:not(:disabled):active {
          transform: translateY(0) scale(0.98);
        }
        .ant-btn-variant-solid.ant-btn-color-primary:not(:disabled) {
          background-image: linear-gradient(
            135deg,
            ${theme.colorPrimary},
            ${theme.colorPrimaryActive}
          );
          border-color: transparent;
        }
        .ant-btn-variant-solid.ant-btn-color-primary:not(:disabled):hover {
          transform: translateY(-1px);
          box-shadow: 0 8px 20px ${primarySoft};
        }

        /* Dashboards: charts as cards that rise in and respond to hover. */
        .dashboard-component-chart-holder {
          border-radius: ${theme.borderRadiusLG}px;
          border: 1px solid ${theme.colorBorderSecondary};
          box-shadow: 0 1px 3px ${shade(theme, 0.05)};
          transition:
            box-shadow 220ms ease,
            border-color 220ms ease;
          animation: ${rise} 420ms ease-out both;
        }
        .dashboard-component-chart-holder:hover {
          border-color: color-mix(
            in srgb,
            ${theme.colorPrimary} 35%,
            ${theme.colorBorderSecondary}
          );
          box-shadow: 0 12px 32px ${shade(theme, 0.1)};
        }
        ${[1, 2, 3, 4, 5, 6]
          .map(
            n =>
              `.grid-content > div:nth-of-type(${n}) .dashboard-component-chart-holder { animation-delay: ${(n - 1) * 60}ms; }`,
          )
          .join('\n')}
        .header-with-actions {
          box-shadow: 0 1px 0 ${theme.colorBorderSecondary};
        }
        [data-test='filter-bar'] {
          background: ${theme.colorBgContainer};
          border-right: 1px solid ${theme.colorBorderSecondary};
        }

        /* Lists: tables framed as cards, rows that respond. */
        .ant-table-wrapper .ant-table {
          border: 1px solid ${theme.colorBorderSecondary};
          border-radius: ${theme.borderRadiusLG}px;
          overflow: hidden;
        }
        .ant-table-wrapper .ant-table-tbody > tr > td {
          transition: background-color 150ms;
        }

        /* Cards (home, card views): lift on hover. */
        [data-test='styled-card'],
        .ant-card-hoverable {
          transition:
            transform 220ms ease,
            box-shadow 220ms ease,
            border-color 220ms ease;
          animation: ${rise} 380ms ease-out both;
        }
        [data-test='styled-card']:hover,
        .ant-card-hoverable:hover {
          transform: translateY(-3px);
          border-color: color-mix(
            in srgb,
            ${theme.colorPrimary} 35%,
            ${theme.colorBorderSecondary}
          );
          box-shadow: 0 14px 32px ${shade(theme, 0.12)};
        }

        /* Overlays: softer, deeper elevation. */
        .ant-modal .ant-modal-content,
        .ant-dropdown .ant-dropdown-menu,
        .ant-popover .ant-popover-inner,
        .ant-select-dropdown {
          box-shadow: 0 16px 40px ${shade(theme, 0.14)};
        }
        .ant-modal .ant-modal-content {
          animation: ${rise} 220ms ease-out;
        }

        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation: none !important;
            transition: none !important;
          }
        }
      `}
    />
  );
}
