// 달력 오른쪽 열 「메일 현황」(2026-12-07 소유자 결정 — 「중분류로 나눠 몇 통 처리가 안 됐는지」):
// 그룹웨어 메일함 중분류(받은편지함 바로 아래 폴더, 하위 폴더 합산)별 안 읽은 메일 수. 읽음 상태는 그룹웨어 기준(서버 스냅숏).
// 줄을 누르면 메일 화면이 그 중분류의 안 읽은 메일로 열린다. 옛 「내 몫 · 회신 대기」 목록은 할 일 화면의 「회신:」 할 일과 겹쳐 뺐다.
import type { ReactElement } from 'react';
import { MAIL_FOLDER_GROUP_OTHER } from '../../../../shared/mailThread';
import type { MailFolderGroup } from '../../../../shared/types';
import { useMailboxSummary } from '../../../hooks/useMailbox';
import { cls } from '../../../lib/cls';

export interface MailGroupsPanelProps {
  /** 메일 화면을 안 읽음 필터로 연다. folder 가 null 이면 메일함 전체 */
  onOpenUnread: (folder: string | null) => void;
}

export function MailGroupsPanel({ onOpenUnread }: MailGroupsPanelProps): ReactElement {
  const { supported, summary } = useMailboxSummary();
  const groups: readonly MailFolderGroup[] = summary?.groups ?? [];
  const total = groups.reduce((n, g) => n + g.unread, 0);
  const ready = summary?.state === 'ready' || summary?.state === 'error';

  let note: string | null = null;
  if (!supported) note = '이 앱 연결에는 메일함이 없습니다.';
  else if (!summary || summary.state === 'indexing') note = '메일함을 읽는 중입니다…';
  else if (!ready) note = summary.problem ?? '메일함을 쓸 수 없습니다.';
  else if (groups.length === 0) note = '받은 메일이 없습니다.';

  return (
    <section className="mine mail-groups" aria-labelledby="mine-title" data-testid="mail-groups">
      <div className="mail-groups-head">
        <h2 id="mine-title" className="mine-title">
          메일 현황
        </h2>
        {ready && groups.length > 0 && (
          <span className={cls('mail-groups-total', total > 0 && 'is-on')} data-testid="mail-groups-total">
            안 읽음 {total}
          </span>
        )}
      </div>
      {note ? (
        <p className="empty-note" data-testid="mail-groups-note">
          {note}
        </p>
      ) : (
        <ul className="mail-groups-list">
          {groups.map((g) => (
            <li key={g.name}>
              <button
                type="button"
                className={cls('mail-groups-row', g.unread > 0 && 'has-unread')}
                data-testid="mail-group"
                data-name={g.name}
                data-unread={g.unread}
                title={`${g.name} — 안 읽음 ${g.unread}통 / 전체 ${g.count}통`}
                // 「기타」(그룹웨어 폴더를 모르는 옛 메일)는 한 폴더로 고를 수 없어 안 읽음 전체를 연다
                onClick={() => onOpenUnread(g.name === MAIL_FOLDER_GROUP_OTHER ? null : g.name)}
              >
                <span className="mail-groups-name">{g.name}</span>
                <span className="mail-groups-num">{g.unread}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!note && <p className="mail-groups-foot">그룹웨어 읽음 상태 기준 · 보낸편지함 제외</p>}
    </section>
  );
}
