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
  Checkbox,
  Divider,
  Flex,
  Input,
  Loading,
  Modal,
  Select,
  Typography,
} from '@superset-ui/core/components';
import { Icons } from '@superset-ui/core/components/Icons';
import { useToasts } from 'src/components/MessageToasts/withToasts';
import copyTextToClipboard from 'src/utils/copy';
import getBootstrapData from 'src/utils/getBootstrapData';
import SubjectPicker, {
  mapPickerValuesToSubjects,
  type SubjectPickerValue,
} from 'src/features/subjects/SubjectPicker';
import { SubjectSelectLabel } from 'src/features/subjects/SubjectSelectLabel';
import type Subject from 'src/types/Subject';
import {
  Access,
  change,
  closesDown,
  grant,
  isOpen,
  opensUp,
  people,
  Permission,
  revoke,
  ShareResource,
} from './access';
import { loadAccess, notifyPeople, saveAccess } from './api';

const PERMISSIONS = [
  { value: 'view', label: t('Can view') },
  { value: 'edit', label: t('Can edit') },
];

/** Sharing also grants the data behind an item (VIEWER_PROMISCUOUS_MODE). */
const sharingGrantsData = () =>
  Boolean(getBootstrapData().common?.conf?.VIEWER_PROMISCUOUS_MODE);

const PersonRow = styled.div`
  ${({ theme }) => css`
    display: flex;
    align-items: center;
    gap: ${theme.sizeUnit * 2}px;
    padding: ${theme.sizeUnit * 2}px 0;
    border-bottom: 1px solid ${theme.colorBorderSecondary};
    &:last-of-type {
      border-bottom: none;
    }
  `}
`;

const Who = styled.div`
  flex: 1;
  min-width: 0;
`;

export interface ShareModalProps {
  resource: ShareResource;
  id: number;
  title: string;
  /** Link that Copy link puts on the clipboard. */
  link: string;
  /** The user may change who has access (an editor of the item). */
  canManage: boolean;
  show: boolean;
  onHide: () => void;
}

/** Power BI-style Share dialog: add people, copy the link, manage access. */
export function ShareModal({
  resource,
  id,
  title,
  link,
  canManage,
  show,
  onHide,
}: ShareModalProps) {
  const { addSuccessToast, addDangerToast } = useToasts();
  const [access, setAccess] = useState<Access | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<SubjectPickerValue[]>([]);
  const [permission, setPermission] = useState<Permission>('view');
  const [notify, setNotify] = useState(true);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const noun = resource === 'dashboard' ? t('dashboard') : t('chart');

  useEffect(() => {
    if (!show) return undefined;
    let live = true;
    loadAccess(resource, id)
      .then(result => live && setAccess(result))
      .catch(err => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [show, resource, id]);

  const apply = async (next: Access) => {
    setBusy(true);
    try {
      const saved = await saveAccess(resource, id, next);
      setAccess(saved);
      setError(null);
      return saved;
    } catch (err) {
      setError((err as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!access || !picked.length) return;
    const subjects = mapPickerValuesToSubjects(picked);
    const saved = await apply(grant(access, subjects, permission));
    if (!saved) return;
    setPicked([]);
    setMessage('');
    if (!notify) {
      addSuccessToast(t('Shared with %s', subjects.length));
      return;
    }
    try {
      const { sent, failed } = await notifyPeople(
        resource,
        id,
        subjects.map(s => s.id),
        permission,
        message,
      );
      if (failed) {
        addDangerToast(t('Shared, but %s emails could not be sent', failed));
      } else {
        addSuccessToast(t('Shared and emailed %s people', sent));
      }
    } catch (err) {
      addDangerToast(
        t('Shared, but the emails failed: %s', (err as Error).message),
      );
    }
  };

  const copyLink = async () => {
    try {
      await copyTextToClipboard(() => Promise.resolve(link));
      addSuccessToast(t('Link copied'));
    } catch {
      addDangerToast(t('Could not copy the link'));
    }
  };

  const pending =
    access && picked.length
      ? grant(access, mapPickerValuesToSubjects(picked), permission)
      : null;

  const changeOf = (subject: Subject, to: Permission) =>
    access ? change(access, subject, to) : null;

  return (
    <Modal
      show={show}
      onHide={onHide}
      title={t('Share "%s"', title)}
      width={620}
      destroyOnHidden
      footer={
        <Flex justify="space-between">
          <Button
            buttonStyle="secondary"
            icon={<Icons.LinkOutlined iconSize="m" />}
            onClick={copyLink}
            data-test="share-copy-link"
          >
            {t('Copy link')}
          </Button>
          <Button buttonStyle="primary" onClick={onHide}>
            {t('Done')}
          </Button>
        </Flex>
      }
    >
      {error && (
        <Alert type="error" message={error} style={{ marginBottom: 12 }} />
      )}
      {!access && !error && <Loading position="inline-centered" />}
      {access && (
        <Flex vertical gap="middle">
          {canManage ? (
            <Flex vertical gap="small" data-test="share-add-people">
              <Typography.Text strong>{t('Share with people')}</Typography.Text>
              <Flex gap="small" align="start">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <SubjectPicker
                    relatedUrl={`/api/v1/${resource}/related/viewers`}
                    ariaLabel={t('People, roles or groups')}
                    placeholder={t('Enter a name, role or group')}
                    value={picked}
                    onChange={setPicked}
                    disabled={busy}
                    dataTest="share-people"
                  />
                </div>
                <div style={{ width: 130 }}>
                  <Select
                    ariaLabel={t('Permission')}
                    value={permission}
                    options={PERMISSIONS}
                    onChange={value => setPermission(value as Permission)}
                  />
                </div>
              </Flex>
              {pending && closesDown(access, pending) && (
                <Alert
                  type="warning"
                  message={t(
                    'Everyone who can read this %s’s data can open it today. Sharing it for viewing makes it private to the people you add, its editors and admins.',
                    noun,
                  )}
                />
              )}
              {!sharingGrantsData() && (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {resource === 'dashboard'
                    ? t(
                        'People also need access to the data behind this dashboard to see its charts.',
                      )
                    : t(
                        'People also need access to the data behind this chart to see it.',
                      )}
                </Typography.Text>
              )}
              <Checkbox
                checked={notify}
                onChange={event => setNotify(event.target.checked)}
              >
                {t('Notify people by email')}
              </Checkbox>
              {notify && (
                <Input.TextArea
                  aria-label={t('Message')}
                  placeholder={t('Add a message (optional)')}
                  value={message}
                  maxLength={1000}
                  autoSize={{ minRows: 2, maxRows: 5 }}
                  onChange={event => setMessage(event.target.value)}
                />
              )}
              <Flex justify="end">
                <Button
                  buttonStyle="primary"
                  icon={<Icons.UserAddOutlined iconSize="m" />}
                  disabled={!picked.length}
                  loading={busy}
                  onClick={share}
                  data-test="share-submit"
                >
                  {t('Share')}
                </Button>
              </Flex>
            </Flex>
          ) : (
            <Alert
              type="info"
              message={t(
                'Only editors of this %s can share it. You can copy the link for people who already have access.',
                noun,
              )}
            />
          )}

          <Divider style={{ margin: 0 }} />

          <Flex vertical gap="small" data-test="share-people-with-access">
            <Typography.Text strong>{t('People with access')}</Typography.Text>
            <Flex gap="small" align="center">
              {isOpen(access) ? (
                <Icons.UnlockOutlined iconSize="m" />
              ) : (
                <Icons.LockOutlined iconSize="m" />
              )}
              <Typography.Text type="secondary" data-test="share-access-mode">
                {isOpen(access)
                  ? t(
                      'Anyone who can read the data can view. The people below can also edit or view.',
                    )
                  : t('Only the people below and admins can open it.')}
              </Typography.Text>
            </Flex>
            <div>
              {people(access).map(({ subject, permission: current }) => {
                const removed = revoke(access, subject);
                return (
                  <PersonRow key={subject.id}>
                    <Who>
                      <SubjectSelectLabel
                        label={subject.label ?? String(subject.id)}
                        type={subject.type}
                        secondaryLabel={subject.secondary_label}
                      />
                    </Who>
                    {canManage ? (
                      <>
                        <div style={{ width: 120 }}>
                          <Select
                            ariaLabel={t('Permission for %s', subject.label)}
                            value={current}
                            options={PERMISSIONS}
                            disabled={busy}
                            onChange={value => {
                              const next = changeOf(
                                subject,
                                value as Permission,
                              );
                              if (next) apply(next);
                            }}
                          />
                        </div>
                        <Button
                          buttonStyle="link"
                          buttonSize="xsmall"
                          aria-label={t('Remove %s', subject.label)}
                          title={
                            opensUp(access, removed)
                              ? t(
                                  'Removing the last viewer opens this to everyone who can read the data',
                                )
                              : t('Remove access')
                          }
                          disabled={busy}
                          onClick={() => apply(removed)}
                          icon={<Icons.DeleteOutlined iconSize="m" />}
                        />
                      </>
                    ) : (
                      <Typography.Text type="secondary">
                        {current === 'edit' ? t('Can edit') : t('Can view')}
                      </Typography.Text>
                    )}
                  </PersonRow>
                );
              })}
              {!people(access).length && (
                <Typography.Text type="secondary">
                  {t('No one is listed yet.')}
                </Typography.Text>
              )}
            </div>
            {canManage && !isOpen(access) && access.viewers.length === 1 && (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t(
                  'Removing the last viewer opens this %s to everyone who can read its data.',
                  noun,
                )}
              </Typography.Text>
            )}
          </Flex>
        </Flex>
      )}
    </Modal>
  );
}
