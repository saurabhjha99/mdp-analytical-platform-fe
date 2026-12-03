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
import { t } from '@apache-superset/core/translation';
import { css, styled } from '@apache-superset/core/theme';
import { Alert } from '@apache-superset/core/components';
import {
  Button,
  Flex,
  Input,
  Loading,
  Modal,
  Select,
  Switch,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import SubjectPicker, {
  mapSubjectPickerValuesToIds,
  normalizeSubjectsToPickerValues,
  type SubjectPickerValue,
} from 'src/features/subjects/SubjectPicker';
import {
  AppDetail,
  createApp,
  Entry,
  getApp,
  move,
  Section,
  updateApp,
  WorkspaceDashboard,
} from './api';

const SectionBox = styled.div`
  ${({ theme }) => css`
    border: 1px solid ${theme.colorBorderSecondary};
    border-radius: ${theme.borderRadius}px;
    padding: ${theme.sizeUnit * 3}px;
  `}
`;

interface Props {
  show: boolean;
  workspaceUuid: string;
  /** The app to edit; a new one is made when absent. */
  appUuid?: string;
  /** The workspace's dashboards, which an app can show. */
  dashboards: WorkspaceDashboard[];
  onHide: () => void;
  onSaved: (app: AppDetail) => void;
}

const EMPTY: Section[] = [{ title: '', items: [] }];

function Arrows({
  index,
  count,
  onMove,
  onRemove,
  label,
}: {
  index: number;
  count: number;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  label: string;
}) {
  return (
    <Flex gap={2}>
      <Button
        buttonStyle="link"
        buttonSize="xsmall"
        aria-label={t('Move %s up', label)}
        disabled={index === 0}
        onClick={() => onMove(-1)}
        icon={<Icons.CaretUpOutlined iconSize="s" />}
      />
      <Button
        buttonStyle="link"
        buttonSize="xsmall"
        aria-label={t('Move %s down', label)}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
        icon={<Icons.CaretDownOutlined iconSize="s" />}
      />
      <Button
        buttonStyle="link"
        buttonSize="xsmall"
        aria-label={t('Remove %s', label)}
        onClick={onRemove}
        icon={<Icons.DeleteOutlined iconSize="s" />}
      />
    </Flex>
  );
}

/** Create or edit an app: what it shows, in what order, and to whom. */
export default function AppEditorModal({
  show,
  workspaceUuid,
  appUuid,
  dashboards,
  onHide,
  onSaved,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sections, setSections] = useState<Section[]>(EMPTY);
  const [audience, setAudience] = useState<SubjectPickerValue[]>([]);
  const [published, setPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!show) return undefined;
    setError(null);
    if (!appUuid) {
      setName('');
      setDescription('');
      setSections(EMPTY);
      setAudience([]);
      setPublished(false);
      return undefined;
    }
    let live = true;
    setLoading(true);
    getApp(appUuid)
      .then(app => {
        if (!live) return;
        setName(app.name);
        setDescription(app.description ?? '');
        setSections(
          app.navigation_source?.length ? app.navigation_source : EMPTY,
        );
        setAudience(normalizeSubjectsToPickerValues(app.audience ?? []));
        setPublished(app.published);
      })
      .catch(e => live && setError((e as Error).message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [show, appUuid]);

  const titleOf = (id: number) =>
    dashboards.find(d => d.id === id)?.title ?? t('Dashboard %s', id);

  const setSection = (index: number, section: Section) =>
    setSections(sections.map((s, i) => (i === index ? section : s)));

  const setItem = (sectionIndex: number, itemIndex: number, item: Entry) => {
    const section = sections[sectionIndex];
    setSection(sectionIndex, {
      ...section,
      items: section.items.map((e, i) => (i === itemIndex ? item : e)),
    });
  };

  const used = new Set(
    sections.flatMap(s =>
      s.items.flatMap(e => (e.type === 'dashboard' ? [e.id] : [])),
    ),
  );
  const drafts = dashboards.filter(d => used.has(d.id) && !d.published);

  const save = async () => {
    setSaving(true);
    setError(null);
    const input = {
      name: name.trim(),
      description,
      navigation: sections,
      audience: mapSubjectPickerValuesToIds(audience),
      published,
    };
    try {
      onSaved(
        appUuid
          ? await updateApp(appUuid, input)
          : await createApp(workspaceUuid, input),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const sectionEditor = (section: Section, index: number) => (
    <SectionBox key={index} data-test="app-section">
      <Flex vertical gap="small">
        <Flex gap="small" align="center">
          <Input
            value={section.title}
            placeholder={t('Section title (optional)')}
            aria-label={t('Section %s title', index + 1)}
            maxLength={200}
            onChange={e =>
              setSection(index, { ...section, title: e.target.value })
            }
          />
          <Arrows
            index={index}
            count={sections.length}
            label={t('section %s', index + 1)}
            onMove={by => setSections(move(sections, index, by))}
            onRemove={() => setSections(sections.filter((_, i) => i !== index))}
          />
        </Flex>
        {section.items.map((item, itemIndex) => (
          <Flex key={itemIndex} gap="small" align="center">
            {item.type === 'dashboard' ? (
              <>
                <Icons.DashboardOutlined iconSize="m" />
                <Select
                  ariaLabel={t('Dashboard')}
                  value={item.id}
                  options={dashboards.map(d => ({
                    value: d.id,
                    label: d.published ? d.title : t('%s (draft)', d.title),
                  }))}
                  onChange={value =>
                    setItem(index, itemIndex, {
                      type: 'dashboard',
                      id: Number(value),
                    })
                  }
                  css={css`
                    flex: 1;
                  `}
                />
              </>
            ) : (
              <>
                <Icons.LinkOutlined iconSize="m" />
                <Input
                  value={item.title}
                  placeholder={t('Link text')}
                  aria-label={t('Link text')}
                  onChange={e =>
                    setItem(index, itemIndex, {
                      ...item,
                      title: e.target.value,
                    })
                  }
                />
                <Input
                  value={item.url}
                  placeholder="https://"
                  aria-label={t('Link address')}
                  onChange={e =>
                    setItem(index, itemIndex, { ...item, url: e.target.value })
                  }
                />
              </>
            )}
            <Arrows
              index={itemIndex}
              count={section.items.length}
              label={
                item.type === 'dashboard'
                  ? titleOf(item.id)
                  : item.title || t('link')
              }
              onMove={by =>
                setSection(index, {
                  ...section,
                  items: move(section.items, itemIndex, by),
                })
              }
              onRemove={() =>
                setSection(index, {
                  ...section,
                  items: section.items.filter((_, i) => i !== itemIndex),
                })
              }
            />
          </Flex>
        ))}
        <Flex gap="small">
          <Button
            buttonStyle="secondary"
            buttonSize="small"
            disabled={!dashboards.length}
            onClick={() => {
              const next =
                dashboards.find(d => !used.has(d.id)) ?? dashboards[0];
              setSection(index, {
                ...section,
                items: [...section.items, { type: 'dashboard', id: next.id }],
              });
            }}
          >
            <Icons.PlusOutlined iconSize="s" /> {t('Dashboard')}
          </Button>
          <Button
            buttonStyle="secondary"
            buttonSize="small"
            onClick={() =>
              setSection(index, {
                ...section,
                items: [...section.items, { type: 'link', title: '', url: '' }],
              })
            }
          >
            <Icons.PlusOutlined iconSize="s" /> {t('Link')}
          </Button>
        </Flex>
      </Flex>
    </SectionBox>
  );

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={appUuid ? t('Edit app') : t('New app')}
      primaryButtonName={t('Save')}
      onHandledPrimaryAction={save}
      disablePrimaryButton={!name.trim() || loading}
      primaryButtonLoading={saving}
      width={720}
      destroyOnHidden
    >
      {loading ? (
        <Loading position="inline-centered" />
      ) : (
        <Flex vertical gap="middle">
          <Flex vertical gap="small">
            <Typography.Text strong>{t('Name')}</Typography.Text>
            <Input
              value={name}
              maxLength={250}
              onChange={e => setName(e.target.value)}
              placeholder={t('For example: Relationship manager book')}
              aria-label={t('App name')}
            />
            <Input.TextArea
              value={description}
              rows={2}
              maxLength={2000}
              onChange={e => setDescription(e.target.value)}
              placeholder={t('What the app is for')}
              aria-label={t('App description')}
            />
          </Flex>
          <Flex vertical gap="small">
            <Typography.Text strong>{t('Navigation')}</Typography.Text>
            <Typography.Text type="secondary">
              {t(
                'Sections of dashboards from this workspace and web links, in the order the audience sees them.',
              )}
            </Typography.Text>
            {sections.map(sectionEditor)}
            <Button
              buttonStyle="link"
              onClick={() =>
                setSections([...sections, { title: '', items: [] }])
              }
            >
              <Icons.PlusOutlined iconSize="s" /> {t('Add section')}
            </Button>
          </Flex>
          <Flex vertical gap="small">
            <Typography.Text strong>{t('Audience')}</Typography.Text>
            <SubjectPicker
              relatedUrl="/api/v1/dashboard/related/viewers"
              ariaLabel={t('App audience')}
              placeholder={t('People, roles or groups')}
              value={audience}
              onChange={setAudience}
              dataTest="app-audience"
            />
            <Typography.Text type="secondary">
              {t(
                'Once published, the audience can open the app and its dashboards. Workspace members always see it.',
              )}
            </Typography.Text>
          </Flex>
          <Flex gap="small" align="center">
            <Switch
              checked={published}
              onChange={setPublished}
              aria-label={t('Published')}
            />
            <Typography.Text>
              {published ? t('Published') : t('Draft (workspace members only)')}
            </Typography.Text>
          </Flex>
          {published && drafts.length > 0 && (
            <Alert
              type="warning"
              message={t(
                'Publish these dashboards first: %s',
                drafts.map(d => d.title).join(', '),
              )}
            />
          )}
          {error && <Alert type="error" message={error} />}
        </Flex>
      )}
    </Modal>
  );
}
