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
import AnalyzeInExcelModal, { ExcelPrefill } from './AnalyzeInExcelModal';
import type { Measure } from './api';

const EVENT = 'mdp:analyze-in-excel';

interface Request {
  datasetId: number;
  prefill?: ExcelPrefill;
}

/** Open the Analyze in Excel dialog from anywhere (e.g. a menu item). */
export function openAnalyzeInExcel(request: Request) {
  window.dispatchEvent(new CustomEvent<Request>(EVENT, { detail: request }));
}

type FormData = Record<string, unknown>;

const isMeasure = (value: unknown): value is Measure =>
  typeof value === 'string' ||
  (typeof value === 'object' &&
    value !== null &&
    'label' in value &&
    'expressionType' in value);

/** Dimensions and measures of a chart, to start a feed from it. */
export function prefillFromFormData(
  formData: FormData,
  name?: string,
): ExcelPrefill {
  const columns = [
    formData.x_axis,
    ...((formData.groupby as unknown[]) ?? []),
    ...((formData.columns as unknown[]) ?? []),
  ].filter((c): c is string => typeof c === 'string');
  const metrics = [
    formData.metric,
    ...((formData.metrics as unknown[]) ?? []),
  ].filter(isMeasure);
  return {
    name,
    columns: [...new Set(columns)],
    metrics: metrics.filter(
      (m, i) =>
        metrics.findIndex(o =>
          typeof m === 'string'
            ? o === m
            : typeof o !== 'string' && o.label === m.label,
        ) === i,
    ),
  };
}

/** The dataset id in a "<id>__table" datasource key. */
export function datasetIdOf(datasource: unknown): number | null {
  if (typeof datasource !== 'string') return null;
  const [id, type] = datasource.split('__');
  return type === 'table' && /^\d+$/.test(id) ? Number(id) : null;
}

/** Renders the dialog when openAnalyzeInExcel is called. */
export default function AnalyzeInExcelHost() {
  const [request, setRequest] = useState<Request | null>(null);
  useEffect(() => {
    const listener = (event: Event) =>
      setRequest((event as CustomEvent<Request>).detail);
    window.addEventListener(EVENT, listener);
    return () => window.removeEventListener(EVENT, listener);
  }, []);
  if (!request) return null;
  return (
    <AnalyzeInExcelModal
      show
      datasetId={request.datasetId}
      prefill={request.prefill}
      onHide={() => setRequest(null)}
    />
  );
}
