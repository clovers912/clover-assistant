// 클립보드 복사(설정·처음 설정 화면의 [복사] 단추가 같이 쓴다).

/**
 * 글자를 클립보드에 넣는다. navigator.clipboard 가 막혀 있으면(권한 처리기가 거부 등) 숨은 입력 칸 + execCommand('copy'),
 * 그것도 안 되면 false(부른 쪽이 글자를 골라 두고 Ctrl+C 를 안내한다).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 아래 방법으로
  }
  try {
    const active = document.activeElement as HTMLElement | null;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    active?.focus();
    return ok;
  } catch {
    return false;
  }
}
