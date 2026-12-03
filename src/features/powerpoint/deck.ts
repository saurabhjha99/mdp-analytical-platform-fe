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
 * Building the PowerPoint deck (of01): a title slide, then one slide per
 * chart or per page, each picture fitted to the slide, with a footer naming
 * the dashboard, the sensitivity label and the page number.
 */
import type { Shot } from './capture';

export interface DeckInput {
  dashboard: string;
  url: string;
  exportedOn: string;
  filters: string[];
  label: { name: string; color: string } | null;
  sections: { title: string | null; shots: Shot[] }[];
}

// 16:9, in inches.
const W = 13.333;
const H = 7.5;
const MARGIN = 0.4;
const TITLE_H = 0.6;
const FOOTER_H = 0.35;

/** The largest box with the picture's proportions that fits the area. */
export function fit(
  width: number,
  height: number,
  box: { x: number; y: number; w: number; h: number },
) {
  const ratio = Math.min(box.w / width, box.h / height);
  const w = width * ratio;
  const h = height * ratio;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

const hex = (color: string) => color.replace('#', '').slice(0, 6).toUpperCase();

/** The deck as a Blob (pptxgenjs is loaded only when exporting). */
export async function buildDeck(input: DeckInput): Promise<Blob> {
  const { default: PptxGenJS } = await import(
    /* webpackChunkName: "pptxgenjs" */ 'pptxgenjs'
  );
  const deck = new PptxGenJS();
  deck.layout = 'LAYOUT_WIDE';
  deck.title = input.dashboard;
  deck.author = '';
  deck.company = '';
  // Shown in File > Info > Properties, as labelled Office files carry it.
  deck.subject = input.label ? `Sensitivity: ${input.label.name}` : '';

  const total = input.sections.reduce((n, s) => n + s.shots.length, 0) + 1;
  let page = 1;
  const footer = (slide: ReturnType<typeof deck.addSlide>) => {
    slide.addText(
      [input.dashboard, input.label?.name, `${page} / ${total}`]
        .filter(Boolean)
        .join('   ·   '),
      {
        x: MARGIN,
        y: H - FOOTER_H - 0.1,
        w: W - 2 * MARGIN,
        h: FOOTER_H,
        fontSize: 10,
        color: input.label ? hex(input.label.color) : '666666',
        align: 'right',
      },
    );
    page += 1;
  };

  const cover = deck.addSlide();
  cover.addText(input.dashboard, {
    x: MARGIN,
    y: 2.2,
    w: W - 2 * MARGIN,
    h: 1,
    fontSize: 36,
    bold: true,
    color: '222222',
  });
  cover.addText(
    [
      { text: `Exported ${input.exportedOn}`, options: { breakLine: true } },
      ...(input.filters.length
        ? [
            { text: 'Filters: ', options: { bold: true } },
            { text: input.filters.join('; '), options: { breakLine: true } },
          ]
        : [{ text: 'No filters applied', options: { breakLine: true } }]),
      { text: input.url, options: { hyperlink: { url: input.url } } },
    ],
    {
      x: MARGIN,
      y: 3.3,
      w: W - 2 * MARGIN,
      h: 1.6,
      fontSize: 14,
      color: '555555',
    },
  );
  if (input.label) {
    cover.addText(input.label.name, {
      x: MARGIN,
      y: 1.5,
      w: 3,
      h: 0.45,
      fontSize: 14,
      bold: true,
      color: 'FFFFFF',
      fill: { color: hex(input.label.color) },
      align: 'center',
    });
  }
  footer(cover);

  input.sections.forEach(section => {
    section.shots.forEach(shot => {
      const slide = deck.addSlide();
      const heading = [section.title, shot.title].filter(Boolean).join(' — ');
      slide.addText(heading, {
        x: MARGIN,
        y: 0.25,
        w: W - 2 * MARGIN,
        h: TITLE_H,
        fontSize: 22,
        bold: true,
        color: '222222',
      });
      slide.addImage({
        data: shot.image,
        ...fit(shot.width, shot.height, {
          x: MARGIN,
          y: 0.25 + TITLE_H + 0.15,
          w: W - 2 * MARGIN,
          h: H - (0.25 + TITLE_H + 0.15) - FOOTER_H - 0.2,
        }),
      });
      footer(slide);
    });
  });

  return (await deck.write({ outputType: 'blob' })) as Blob;
}
