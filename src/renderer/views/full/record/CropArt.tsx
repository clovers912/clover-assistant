// 밭 작물 그림(2026-12-16) — 32×32 SVG. 새싹은 모두 같고, 끝낸 일은 작물마다 열매·꽃.
// 클로버 톤으로 새로 그린 단순한 그림(게임 그림을 옮기지 않는다). 장식이라 aria-hidden.
import type { ReactElement } from 'react';
import type { FarmCrop } from '../../../../shared/farm';

const LEAF = '#5aa67e';
const LEAF_DARK = '#3f8a63';
const STEM = '#4f9a70';

function Mound(): ReactElement {
  return <ellipse cx="16" cy="28.5" rx="9" ry="2.6" fill="#8a5a3c" opacity="0.55" />;
}

function Sprout(): ReactElement {
  return (
    <>
      <Mound />
      <path d="M16 28 V20" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 22 C11 22 9.5 18 10 15.5 C13.5 15.5 16 18 16 22 Z" fill={LEAF} />
      <path d="M16 21 C21 21 22.5 17 22 14.5 C18.5 14.5 16 17 16 21 Z" fill={LEAF_DARK} />
    </>
  );
}

function Ripe({ crop }: { crop: FarmCrop }): ReactElement {
  switch (crop) {
    case 'carrot':
      return (
        <>
          <path d="M16 18 C13 12 12 9 12.5 6 M16 18 C16 12 16 8 16.5 5 M16 18 C19 12 20.5 9 20 6.5" stroke={LEAF} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <Mound />
          <path d="M11.5 19 H20.5 L16.6 30 H15.4 Z" fill="#f08a3c" />
          <path d="M13 22 H15 M17 24.5 H19" stroke="#c9692a" strokeWidth="1" strokeLinecap="round" />
        </>
      );
    case 'tomato':
      return (
        <>
          <Mound />
          <path d="M16 28 V8" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 13 C11 12 9 9 9.5 7 C12.5 7 15 9 16 13 Z M16 11 C20 10 22.5 7.5 22.5 5.5 C19.5 5.5 17 8 16 11 Z" fill={LEAF} />
          <circle cx="11.5" cy="19.5" r="4.2" fill="#e8564a" />
          <circle cx="20.5" cy="17.5" r="4" fill="#ef6a55" />
          <circle cx="10.3" cy="18.2" r="1.1" fill="#fff" opacity="0.6" />
          <circle cx="19.3" cy="16.2" r="1" fill="#fff" opacity="0.6" />
          <path d="M11.5 15.6 l-1.2 -1 M11.5 15.6 l1.2 -1 M20.5 13.8 l-1.1 -1 M20.5 13.8 l1.1 -1" stroke={LEAF_DARK} strokeWidth="1.1" strokeLinecap="round" />
        </>
      );
    case 'pumpkin':
      return (
        <>
          <Mound />
          <path d="M20 10 C24 7 27 9 27 11.5 C24.5 12.5 21.5 12 20 10 Z" fill={LEAF} />
          <path d="M16 15 C16.5 12 17.5 10.5 19.5 9.5" stroke="#6b8f3a" strokeWidth="2" strokeLinecap="round" fill="none" />
          <ellipse cx="16" cy="22" rx="10" ry="7" fill="#f2953e" />
          <path d="M16 15.5 C13 18 13 26 16 28.8 M16 15.5 C19 18 19 26 16 28.8 M10.5 17 C7.5 20 8 25.5 11 27.5 M21.5 17 C24.5 20 24 25.5 21 27.5" stroke="#d8742a" strokeWidth="1.1" fill="none" />
        </>
      );
    case 'strawberry':
      return (
        <>
          <Mound />
          <path d="M9 17 C5 15 5 11 7 9.5 C10 10.5 11 13.5 9 17 Z M23 17 C27 15 27 11 25 9.5 C22 10.5 21 13.5 23 17 Z" fill={LEAF} />
          <path d="M16 14 C21.5 14 23 17.5 21.5 21.5 C20 25.5 17.5 28 16 28.5 C14.5 28 12 25.5 10.5 21.5 C9 17.5 10.5 14 16 14 Z" fill="#e94b5c" />
          <path d="M12 13.5 L14 15.5 L16 12.8 L18 15.5 L20 13.5 L19 16.3 H13 Z" fill={LEAF_DARK} />
          <g fill="#ffe08a">
            <circle cx="13.5" cy="19" r="0.7" />
            <circle cx="18.5" cy="19" r="0.7" />
            <circle cx="16" cy="21.5" r="0.7" />
            <circle cx="13.8" cy="23.8" r="0.7" />
            <circle cx="18.2" cy="23.8" r="0.7" />
          </g>
        </>
      );
    case 'corn':
      return (
        <>
          <Mound />
          <path d="M16 28.5 V4" stroke={STEM} strokeWidth="2" strokeLinecap="round" />
          <path d="M16 20 C11 18 8 14 7.5 10 C11 11.5 14 15 16 20 Z M16 24 C21 22.5 24 19 25 15 C21.5 16 18 19.5 16 24 Z" fill={LEAF} />
          <ellipse cx="19.6" cy="12.5" rx="3" ry="6" fill="#f6cf4a" transform="rotate(14 19.6 12.5)" />
          <path d="M17.5 7.5 L19 18 M20 7 L21.2 17.6" stroke="#e2b23a" strokeWidth="0.9" />
          <path d="M16 19.5 C18 17.5 19.5 15 19.8 12 C21.5 14.5 21 18 18.5 19.5 Z" fill="#8cc17a" />
        </>
      );
    case 'sunflower':
      return (
        <>
          <Mound />
          <path d="M16 28.5 V13" stroke={STEM} strokeWidth="2" strokeLinecap="round" />
          <path d="M16 22 C11.5 21.5 9.5 18.5 9.5 16.5 C12.5 16.5 15 18.5 16 22 Z M16 24 C20.5 23.5 22.5 20.5 22.5 18.5 C19.5 18.5 17 20.5 16 24 Z" fill={LEAF} />
          <g fill="#f8c93c">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <ellipse key={a} cx="16" cy="4.6" rx="2.2" ry="3.4" transform={`rotate(${a} 16 9.5)`} />
            ))}
          </g>
          <circle cx="16" cy="9.5" r="3.6" fill="#8a5a2b" />
          <circle cx="15" cy="8.6" r="0.8" fill="#b07a40" />
        </>
      );
    case 'tulip':
      return (
        <>
          <Mound />
          <path d="M16 28.5 V12" stroke={STEM} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 27 C10 24 9 18.5 10 15 C13.5 17 15.5 21 16 27 Z" fill={LEAF} />
          <path d="M16 26 C21 23.5 22.5 19.5 22 16.5 C19 18 16.8 21.5 16 26 Z" fill={LEAF_DARK} />
          <path d="M10.5 6 L13 9 L16 4.5 L19 9 L21.5 6 C22 11 20 14.5 16 14.5 C12 14.5 10 11 10.5 6 Z" fill="#f07fa6" />
          <path d="M16 4.5 L14.2 11 M16 4.5 L17.8 11" stroke="#d75e8a" strokeWidth="0.8" />
        </>
      );
    case 'clover':
      return (
        <>
          <Mound />
          <path d="M16 28.5 C16 24 15 21 13.5 18" stroke={STEM} strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <g fill={LEAF}>
            <path d="M16 15 C12 11 13 7.5 15.5 8.5 C16.5 6 20 7 16 15 Z" transform="rotate(-6 16 15)" />
            <path d="M16 15 C11.5 16.5 9 13.5 11 11.5 C9.5 9.5 12.5 7.5 16 15 Z" />
            <path d="M16 15 C20.5 16.5 23 13.5 21 11.5 C22.5 9.5 19.5 7.5 16 15 Z" />
          </g>
          <path d="M16 15 L16 10.5 M16 15 L12.5 12.5 M16 15 L19.5 12.5" stroke={LEAF_DARK} strokeWidth="0.7" />
          <circle cx="22.5" cy="21" r="2.6" fill="#fff" />
          <circle cx="22.5" cy="21" r="1" fill="#f4d36b" />
          <path d="M22.5 23.5 V28" stroke={STEM} strokeWidth="1.2" />
        </>
      );
  }
}

export function CropArt({ crop, ripe, size = 28 }: { crop: FarmCrop; ripe: boolean; size?: number }): ReactElement {
  return (
    <svg className="crop-art" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {ripe ? <Ripe crop={crop} /> : <Sprout />}
    </svg>
  );
}

/** 호랑이가 드는 물뿌리개 */
export function WateringCan({ size = 26 }: { size?: number }): ReactElement {
  return (
    <svg className="farm-can" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M6 13 H20 V26 C20 27.5 19 28.5 17.5 28.5 H8.5 C7 28.5 6 27.5 6 26 Z" fill="#7cb6d9" />
      <path d="M20 16 L28.5 9.5 L30 11 L21 20 Z" fill="#6aa3c6" />
      <rect x="27.3" y="7.5" width="4" height="4" rx="1" fill="#5b93b5" transform="rotate(-40 29.3 9.5)" />
      <path d="M8 13 C8 8.5 18 8.5 18 13" stroke="#5b93b5" strokeWidth="2" fill="none" />
      <path d="M8 18 H18" stroke="#a9d3ea" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
