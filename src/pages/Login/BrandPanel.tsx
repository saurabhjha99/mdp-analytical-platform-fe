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
import { t } from '@apache-superset/core/translation';
import { css, keyframes, useTheme } from '@apache-superset/core/theme';
import { Icons } from '@superset-ui/core/components/Icons';
import { ensureStaticPrefix } from 'src/utils/assetUrl';

const drift = keyframes`
  0% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(30px, -20px) scale(1.08); }
  100% { transform: translate(0, 0) scale(1); }
`;

const rise = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
`;

const glow = (
  color: string,
  size: number,
  top: string,
  left: string,
  delay: number,
) => css`
  position: absolute;
  top: ${top};
  left: ${left};
  width: ${size}px;
  height: ${size}px;
  border-radius: 50%;
  background: ${color};
  filter: blur(70px);
  opacity: 0.55;
  animation: ${drift} 14s ease-in-out ${delay}s infinite;
  pointer-events: none;
`;

/** The sign-in page's brand side: the platform's name, mark and promise. */
export default function BrandPanel({ name }: { name: string }) {
  const theme = useTheme();
  const points = [
    {
      icon: <Icons.ThunderboltOutlined iconSize="m" iconColor="#C4B5FD" />,
      text: t('Ask AI about any dashboard and see how it got the answer'),
    },
    {
      icon: <Icons.BarChartOutlined iconSize="m" iconColor="#C4B5FD" />,
      text: t('Live dashboards, filtered to what you may see'),
    },
    {
      icon: <Icons.MailOutlined iconSize="m" iconColor="#C4B5FD" />,
      text: t('Reports and alerts delivered on your schedule'),
    },
  ];
  return (
    <aside
      data-test="login-brand-panel"
      css={css`
        position: relative;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        min-height: 560px;
        gap: 48px;
        padding: ${theme.sizeUnit * 12}px;
        border-radius: 24px;
        color: #fff;
        background: linear-gradient(
          150deg,
          #1e1b4b 0%,
          #312e81 55%,
          #4c1d95 100%
        );
        box-shadow: 0 24px 60px rgba(30, 27, 75, 0.28);
        @media (max-width: 960px) {
          display: none;
        }
      `}
    >
      <span css={glow('#7C3AED', 320, '-80px', '55%', 0)} />
      <span css={glow('#C026D3', 260, '60%', '-60px', 3)} />
      <span css={glow('#4F46E5', 280, '75%', '60%', 6)} />
      <div
        css={css`
          position: relative;
          display: flex;
          align-items: center;
          gap: ${theme.sizeUnit * 3}px;
          font-size: ${theme.fontSizeLG}px;
          font-weight: 600;
        `}
      >
        <img
          src={ensureStaticPrefix('/static/assets/images/mdp-logo.svg')}
          alt=""
          width={36}
          height={36}
        />
        {name}
      </div>
      <div
        css={css`
          position: relative;
          animation: ${rise} 500ms ease-out both;
        `}
      >
        <h1
          css={css`
            margin: 0 0 ${theme.sizeUnit * 4}px;
            color: #fff;
            font-size: 40px;
            font-weight: 700;
            line-height: 1.15;
            letter-spacing: -0.5px;
          `}
        >
          {t('Your data,')}
          <br />
          <span
            css={css`
              background: linear-gradient(90deg, #a5b4fc, #e879f9);
              -webkit-background-clip: text;
              background-clip: text;
              color: transparent;
            `}
          >
            {t('answered.')}
          </span>
        </h1>
        <ul
          css={css`
            display: flex;
            flex-direction: column;
            gap: ${theme.sizeUnit * 4}px;
            margin: ${theme.sizeUnit * 8}px 0 0;
            padding: 0;
            list-style: none;
          `}
        >
          {points.map((point, i) => (
            <li
              key={point.text}
              css={css`
                display: flex;
                align-items: center;
                gap: ${theme.sizeUnit * 3}px;
                color: rgba(255, 255, 255, 0.86);
                animation: ${rise} 500ms ease-out ${150 + i * 120}ms both;
              `}
            >
              <span
                css={css`
                  display: inline-flex;
                  padding: ${theme.sizeUnit * 2}px;
                  border-radius: 10px;
                  background: rgba(255, 255, 255, 0.1);
                  border: 1px solid rgba(255, 255, 255, 0.14);
                `}
              >
                {point.icon}
              </span>
              {point.text}
            </li>
          ))}
        </ul>
      </div>
      <span
        css={css`
          position: relative;
          color: rgba(255, 255, 255, 0.5);
          font-size: ${theme.fontSizeSM}px;
        `}
      >
        {t('Secure sign-in · your access, your data')}
      </span>
    </aside>
  );
}
