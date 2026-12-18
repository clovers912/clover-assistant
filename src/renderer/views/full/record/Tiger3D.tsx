// 「기록」 밭의 3D 호랑이(2026-12-18 — 소유자 「동물의 숲처럼 움직이게」 · 「실사 빼고 귀엽게」 · 「표정 지을 땐 올려다보게」).
// 모델: 소유자가 그린 비옷 호랑이(정면·후면)를 무료 Hunyuan3D-2mv 데모로 형태만 받아 3.6만 삼각형으로 줄인 것.
// 색: 정면·후면 그림을 앞뒤로 비춰 입히고, 몸은 색 계열별 단색(만화) · 얼굴만 그린 표정(9장) 그대로.
// 뼈대 대신 쉐이더에서 위치로 다리·팔·머리·꼬리 무게를 정해 돌린다. 이 화면이 보일 때만 그린다(30fps).
// WebGL 을 못 쓰면 onFail — 부모가 예전 그림 호랑이를 보여 준다.
import { useEffect, useRef, type ReactElement } from 'react';
import * as THREE from 'three';
import type { TigerMood } from '../../../../shared/tigerTalk';
import modelUrl from '../../../assets/tiger3d/tiger3d.bin?inline';
import frontPng from '../../../assets/tiger3d/front.png';
import backPng from '../../../assets/tiger3d/back.png';
import facesPng from '../../../assets/tiger3d/faces.png';

export type Tiger3DAct = 'idle' | 'walk' | 'water' | 'pet' | 'rest' | 'look';

/** 표정 모음 칸 번호(3×3) */
/** 표정 고르기 단추 이름 — 표정 모음 칸 순서 그대로 */
export const TIGER_FACE_NAMES = ['시큰둥', '신남', '시무룩', '버럭', '깜짝', '뿌듯', '윙크', '흥', '하품'] as const;
export { facesPng as tigerFacesPng };

const FACE = { grumpy: 0, happy: 1, sad: 2, angry: 3, surprised: 4, proud: 5, wink: 6, huff: 7, yawn: 8 } as const;
const MOOD_FACE: Record<TigerMood, number> = { idle: FACE.proud, busy: FACE.angry, done: FACE.happy, night: FACE.yawn };

// 그림 속 캐릭터 상자(정면·후면 굽기 때 잰 값, 0~1)
const BOX_FRONT = new THREE.Vector4(0.1088, 0.1858, 0.8889, 0.8646);
const BOX_BACK = new THREE.Vector4(0.1088, 0.184, 0.8889, 0.8628);
// 표정 붙이기 기준(정면 그림 2/3 크기 · 표정 모음 3/4 크기): 두 눈 가운데와 눈 사이 거리
const FRONT_MID: [number, number] = [432 * (2 / 3), 446 * (2 / 3)];
const CELL_MID: [number, number] = [146 * 0.75, 159 * 0.75];
const FACE_K = (155.6 * (2 / 3)) / (94.7 * 0.75);
const FACE_OVAL = { cx: 432 * (2 / 3), cy: 478 * (2 / 3), rx: 168 * (2 / 3), ry: 140 * (2 / 3), feather: 0.22 };
/** 관절 자리(모델 좌표, 키 -1~1) */
const PIV = { legL: [0.2, -0.62, 0.15], legR: [-0.2, -0.62, 0.15], armL: [0.45, -0.12, 0.15], armR: [-0.45, -0.12, 0.15], tail: [0, -0.62, -0.3], head: [0, 0.08, 0.1] };
const LOOK_UP = -0.42;
const FPS = 30;

interface Assets {
  geo: THREE.BufferGeometry;
  back: THREE.Texture;
  faces: THREE.Texture[];
}
let cache: Promise<Assets> | null = null;

function image(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

function readModel(): THREE.BufferGeometry {
  const bin = atob(modelUrl.slice(modelUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const head = new Uint32Array(bytes.buffer, 0, 2);
  const nv = head[0];
  const ni = head[1];
  const pos = new Float32Array(bytes.buffer, 8, nv * 3);
  const idx = new Uint16Array(bytes.buffer, 8 + nv * 12, ni);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  addVisibility(geo);
  return geo;
}

/** 앞(뒤)에서 실제로 보이는 맨 앞(뒤) 면인지 — 그림이 뒤쪽 면에 한 번 더 찍혀 얼굴이 둘로 보이던 것을 막는다 */
function addVisibility(geo: THREE.BufferGeometry): void {
  const bb = geo.boundingBox as THREE.Box3;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const G = 96;
  const sx = bb.max.x - bb.min.x;
  const sy = bb.max.y - bb.min.y;
  const sz = bb.max.z - bb.min.z;
  const cell = (i: number): number =>
    Math.min(G - 1, Math.floor(((pos.getX(i) - bb.min.x) / sx) * G)) + Math.min(G - 1, Math.floor(((pos.getY(i) - bb.min.y) / sy) * G)) * G;
  let zf: Float32Array = new Float32Array(G * G).fill(-9);
  let zb: Float32Array = new Float32Array(G * G).fill(9);
  for (let i = 0; i < n; i++) {
    const c = cell(i);
    const z = pos.getZ(i);
    if (z > zf[c]) zf[c] = z;
    if (z < zb[c]) zb[c] = z;
  }
  const grow = (a: Float32Array, f: (x: number, y: number) => number): Float32Array => {
    const o = a.slice();
    for (let y = 1; y < G - 1; y++)
      for (let x = 1; x < G - 1; x++) {
        let v = a[y * G + x];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v = f(v, a[(y + dy) * G + x + dx]);
        o[y * G + x] = v;
      }
    return o;
  };
  zf = grow(zf, Math.max);
  zb = grow(zb, Math.min);
  const vis = new Float32Array(n * 2);
  const eps = sz * 0.06;
  for (let i = 0; i < n; i++) {
    const c = cell(i);
    const z = pos.getZ(i);
    vis[i * 2] = Math.max(0, Math.min(1, 1 - (zf[c] - z - eps) / eps));
    vis[i * 2 + 1] = Math.max(0, Math.min(1, 1 - (z - zb[c] - eps) / eps));
  }
  geo.setAttribute('vis', new THREE.BufferAttribute(vis, 2));
}

/** 정면 그림의 얼굴 자리에 표정 9장을 하나씩 붙인 텍스처 */
function faceTextures(front: HTMLImageElement, sheet: HTMLImageElement): THREE.Texture[] {
  const cw = sheet.width / 3;
  const ch = sheet.height / 3;
  const out: THREE.Texture[] = [];
  for (let k = 0; k < 9; k++) {
    const c = document.createElement('canvas');
    c.width = front.width;
    c.height = front.height;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(front, 0, 0);
    const layer = document.createElement('canvas');
    layer.width = c.width;
    layer.height = c.height;
    const lg = layer.getContext('2d') as CanvasRenderingContext2D;
    lg.setTransform(FACE_K, 0, 0, FACE_K, FRONT_MID[0] - CELL_MID[0] * FACE_K, FRONT_MID[1] - CELL_MID[1] * FACE_K);
    lg.drawImage(sheet, (k % 3) * cw, Math.floor(k / 3) * ch, cw, ch, 0, 0, cw, ch);
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.globalCompositeOperation = 'destination-in';
    lg.translate(FACE_OVAL.cx, FACE_OVAL.cy);
    lg.scale(1, FACE_OVAL.ry / FACE_OVAL.rx);
    const grad = lg.createRadialGradient(0, 0, FACE_OVAL.rx * (1 - FACE_OVAL.feather), 0, 0, FACE_OVAL.rx);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = grad;
    lg.beginPath();
    lg.arc(0, 0, FACE_OVAL.rx, 0, Math.PI * 2);
    lg.fill();
    g.drawImage(layer, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    out.push(t);
  }
  return out;
}

function loadAssets(): Promise<Assets> {
  cache ??= Promise.all([image(frontPng), image(backPng), image(facesPng)]).then(([front, backImg, sheet]) => {
    const back = new THREE.Texture(backImg);
    back.colorSpace = THREE.SRGBColorSpace;
    back.needsUpdate = true;
    return { geo: readModel(), back, faces: faceTextures(front, sheet) };
  });
  cache.catch(() => {
    cache = null;
  });
  return cache;
}

const v3 = (a: number[]): string => `vec3(${a.map((x) => x.toFixed(3)).join(',')})`;
const VERT = `
  uniform float uLegL,uLegR,uArmLx,uArmRx,uArmLz,uArmRz,uHeadZ,uHeadX,uTail,uWaddle,uSquash,uBob,uOut;
  attribute vec2 vis; varying vec2 vVis; varying vec3 vP; varying vec3 vWN;
  vec3 rx(vec3 p, vec3 c, float a){ p-=c; float s=sin(a), k=cos(a); return vec3(p.x, k*p.y - s*p.z, s*p.y + k*p.z) + c; }
  vec3 ry(vec3 p, vec3 c, float a){ p-=c; float s=sin(a), k=cos(a); return vec3(k*p.x + s*p.z, p.y, -s*p.x + k*p.z) + c; }
  vec3 rz(vec3 p, vec3 c, float a){ p-=c; float s=sin(a), k=cos(a); return vec3(k*p.x - s*p.y, s*p.x + k*p.y, p.z) + c; }
  vec3 pose(vec3 p, vec3 q, bool dir){
    vec3 O = vec3(0.);
    float tw = (1.0 - smoothstep(-0.42,-0.30,q.z)) * smoothstep(-0.86,-0.78,q.y) * (1.0 - smoothstep(-0.52,-0.44,q.y));
    float legs = 1.0 - smoothstep(-0.72,-0.56,q.y);
    float wl = legs * smoothstep(-0.04,0.06,q.x) * (1.0-tw);
    float wr = legs * (1.0 - smoothstep(-0.06,0.04,q.x)) * (1.0-tw);
    float ay = smoothstep(-0.52,-0.42,q.y) * (1.0 - smoothstep(0.0,0.12,q.y));
    float wal = smoothstep(0.40,0.56,q.x) * ay;
    float war = (1.0 - smoothstep(-0.56,-0.40,q.x)) * ay;
    float wh = smoothstep(0.02,0.18,q.y);
    if (!dir) { vec3 hb = vec3(0., 0.05, 0.05); p = mix(p, (p - hb) * 1.22 + hb + vec3(0., 0.05, 0.), wh); }
    p = mix(p, rx(p, dir?O:${v3(PIV.legL)}, uLegL), wl);
    p = mix(p, rx(p, dir?O:${v3(PIV.legR)}, uLegR), wr);
    p = mix(p, rz(rx(p, dir?O:${v3(PIV.armL)}, uArmLx), dir?O:${v3(PIV.armL)}, uArmLz), wal);
    p = mix(p, rz(rx(p, dir?O:${v3(PIV.armR)}, uArmRx), dir?O:${v3(PIV.armR)}, -uArmRz), war);
    p = mix(p, ry(p, dir?O:${v3(PIV.tail)}, uTail), tw);
    p = mix(p, rx(rz(p, dir?O:${v3(PIV.head)}, uHeadZ), dir?O:${v3(PIV.head)}, uHeadX), wh);
    if (!dir) { p.y = (p.y + 1.0) * uSquash - 1.0; p.xz *= 1.0 + (1.0 - uSquash) * 0.6; }
    p = rz(p, dir?O:vec3(0.,-1.,0.), uWaddle);
    if (!dir) p.y += uBob;
    return p;
  }
  void main(){
    vP = position; vVis = vis;
    vec3 p = pose(position, position, false);
    vec3 n = normalize(pose(normal, position, true));
    vWN = normalize(mat3(modelMatrix) * n);
    p += n * uOut;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const FRAG = `
  uniform sampler2D tF,tB; uniform vec4 bF,bB; uniform vec3 mn,mx,light; varying vec2 vVis; varying vec3 vP; varying vec3 vWN;
  float BIAS;
  vec3 pick(sampler2D t, vec4 b, float h, float v){ return texture2D(t, vec2(mix(b.x,b.z,h), 1.0 - mix(b.y,b.w,v)), BIAS).rgb; }
  void main(){
    vec3 s = mx - mn; float v = (mx.y - vP.y) / s.y;
    float face = (1.0 - smoothstep(0.26, 0.36, length(vec2(vP.x, (vP.y - 0.40) * 1.25)))) * vVis.x;
    BIAS = 3.2 * (1.0 - face);
    vec3 cf = pick(tF, bF, (vP.x - mn.x) / s.x, v);
    vec3 cb = pick(tB, bB, (mx.x - vP.x) / s.x, v);
    float zr = (vP.z - (mn.z + mx.z) * 0.5) / s.z * 2.0;
    vec3 side = mix(cb, cf, smoothstep(-0.25, 0.25, zr * 1.1));
    side = mix(side, vec3(0.94, 0.74, 0.22), smoothstep(0.02, 0.14, vP.y));
    vec3 c = mix(side, cb, vVis.y);
    c = mix(c, cf, vVis.x);
    // 몸은 색 계열별 단색(만화) — 얼굴만 그린 그대로
    vec3 cs = pow(c, vec3(1.0/2.2));
    float mxc = max(cs.r, max(cs.g, cs.b)), mnc = min(cs.r, min(cs.g, cs.b)), dl = mxc - mnc;
    float sat = mxc > 0.0 ? dl / mxc : 0.0;
    float hue = 0.0;
    if (dl > 1e-4) { if (mxc == cs.r) hue = mod((cs.g - cs.b) / dl, 6.0); else if (mxc == cs.g) hue = (cs.b - cs.r) / dl + 2.0; else hue = (cs.r - cs.g) / dl + 4.0; }
    hue *= 60.0;
    vec3 flt = mix(vec3(0.95, 0.60, 0.27), vec3(0.98, 0.86, 0.40), smoothstep(36.0, 44.0, hue));
    flt = mix(flt, vec3(0.96, 0.70, 0.68), 1.0 - smoothstep(8.0, 16.0, hue));
    flt = mix(flt, vec3(1.0, 0.96, 0.89), 1.0 - smoothstep(0.20, 0.32, sat));
    flt = mix(flt, vec3(0.36, 0.25, 0.18), 1.0 - smoothstep(0.30, 0.42, mxc));
    c = mix(pow(flt, vec3(2.2)), c, face);
    float d = max(dot(normalize(vWN), light), 0.);
    gl_FragColor = vec4(c * (0.84 + 0.2 * smoothstep(0.30, 0.36, d)), 1.);
    #include <colorspace_fragment>
  }`;

type Pose = Record<'uLegL' | 'uLegR' | 'uArmLx' | 'uArmRx' | 'uArmLz' | 'uArmRz' | 'uHeadZ' | 'uHeadX' | 'uTail' | 'uWaddle' | 'uSquash' | 'uBob', number>;
const REST: Pose = { uLegL: 0, uLegR: 0, uArmLx: 0, uArmRx: 0, uArmLz: 0, uArmRz: 0, uHeadZ: 0, uHeadX: 0, uTail: 0, uWaddle: 0, uSquash: 1, uBob: 0 };

/** 동작·경과 시간 → 자세 · 몸 방향 · 표정(쉐이더 값) */
function poseOf(act: Tiger3DAct, t: number, at: number, dir: 1 | -1, mood: TigerMood, pick: number): { p: Pose; yaw: number; face: number; can: number } {
  const p: Pose = { ...REST, uTail: Math.sin(t * 1.6) * 0.25 };
  const up = Math.min(1, at / 0.35);
  if (act === 'walk') {
    const ph = t * 9;
    Object.assign(p, {
      uLegL: Math.sin(ph) * 0.55,
      uLegR: -Math.sin(ph) * 0.55,
      uArmLx: -Math.sin(ph) * 0.45,
      uArmRx: Math.sin(ph) * 0.45,
      uArmLz: 0.15,
      uArmRz: 0.15,
      uWaddle: Math.sin(ph) * 0.07,
      uBob: Math.abs(Math.cos(ph)) * 0.06,
      uHeadZ: -Math.sin(ph) * 0.05,
      uTail: Math.sin(ph * 0.5) * 0.4,
    });
    // 옆으로 가도 얼굴이 반쯤은 보이게
    return { p, yaw: dir * 1.05, face: FACE.proud, can: 0 };
  }
  if (act === 'water') {
    if (at < 1.0) {
      const k = Math.min(1, at / 0.3);
      Object.assign(p, { uArmRx: -1.25 * k, uArmRz: 0.25, uHeadX: 0.18 * k, uBob: Math.abs(Math.sin(t * 3)) * 0.02 });
      return { p, yaw: Math.PI - dir * 0.5, face: FACE.surprised, can: k };
    }
    const u = Math.min(1, (at - 1.0) / 0.25);
    Object.assign(p, { uArmRz: 0.6 * u, uHeadX: LOOK_UP * u, uBob: Math.abs(Math.sin(at * 9)) * 0.05 * u });
    return { p, yaw: 0, face: FACE.happy, can: 0 };
  }
  if (act === 'pet') {
    const b = Math.sin(at * 10);
    Object.assign(p, {
      uSquash: 1 - Math.abs(b) * 0.07,
      uBob: Math.abs(b) * 0.05,
      uTail: Math.sin(t * 16) * 0.6,
      uHeadZ: Math.sin(at * 3) * 0.18,
      uArmLz: 0.9 + b * 0.2,
      uArmRz: 0.9 - b * 0.2,
      uHeadX: LOOK_UP * up,
    });
    return { p, yaw: 0, face: at < 0.6 ? FACE.wink : FACE.happy, can: 0 };
  }
  if (act === 'rest') {
    const k = Math.min(1, at / 0.8);
    Object.assign(p, {
      uSquash: 1 - 0.12 * k + Math.sin(t * 2) * 0.012,
      uHeadX: at < 1.4 ? LOOK_UP * 0.6 * k : 0.06 + Math.sin(t * 2) * 0.04,
      uArmLz: -0.15 * k,
      uArmRz: -0.15 * k,
      uTail: Math.sin(t * 0.8) * 0.15,
    });
    return { p, yaw: 0, face: at < 1.4 ? FACE.yawn : FACE.grumpy, can: 0 };
  }
  if (act === 'look') {
    // 고른 표정: 고개를 들어 우리를 올려다본다
    Object.assign(p, { uHeadX: LOOK_UP * up, uBob: Math.abs(Math.sin(at * 6)) * 0.03 * (1 - Math.min(1, at / 1.2)), uTail: Math.sin(t * 5) * 0.4 });
    return { p, yaw: 0, face: pick, can: 0 };
  }
  // 가만히: 우리를 올려다보며 기분 표정
  Object.assign(p, { uHeadX: LOOK_UP * 0.7, uBob: Math.abs(Math.sin(t * 2)) * 0.015, uHeadZ: Math.sin(t * 0.9) * 0.06 });
  return { p, yaw: 0, face: MOOD_FACE[mood], can: 0 };
}

export function Tiger3D({
  act,
  dir,
  mood,
  pick = 0,
  still,
  onFail,
}: {
  act: Tiger3DAct;
  /** 오른쪽 1 · 왼쪽 -1 */
  dir: 1 | -1;
  mood: TigerMood;
  /** act 가 'look' 일 때 지을 표정(TIGER_FACE_NAMES 순서) */
  pick?: number;
  /** 움직임 줄이기 — 동작이 바뀔 때 한 장만 그린다 */
  still: boolean;
  onFail: () => void;
}): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ act, dir, mood, pick, since: performance.now() });
  const kick = useRef<() => void>(() => {});
  if (live.current.act !== act || live.current.pick !== pick) live.current.since = performance.now();
  live.current.act = act;
  live.current.dir = dir;
  live.current.mood = mood;
  live.current.pick = pick;
  useEffect(() => kick.current(), [act, dir, mood, pick]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
    } catch {
      onFail();
      return;
    }
    let stop = false;
    let raf = 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight, false);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, el.clientWidth / el.clientHeight, 0.1, 50);
    // 밭을 내려다보는 각도(45°) — 호랑이는 뒤로 젖혀 얼굴이 우리를 본다
    cam.position.set(0, 4.3, 4.3);
    cam.lookAt(0, 1.12, 0.2);

    loadAssets()
      .then(({ geo, back, faces }) => {
        if (stop) return;
        const bb = geo.boundingBox as THREE.Box3;
        const U: Record<string, THREE.IUniform> = {
          tF: { value: faces[MOOD_FACE[live.current.mood]] },
          tB: { value: back },
          bF: { value: BOX_FRONT },
          bB: { value: BOX_BACK },
          mn: { value: bb.min },
          mx: { value: bb.max },
          light: { value: new THREE.Vector3(0.3, 0.9, 0.5).normalize() },
          uOut: { value: 0 },
        };
        for (const [k, v] of Object.entries(REST)) U[k] = { value: v };
        const body = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG }));
        const line = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            uniforms: { ...U, uOut: { value: 0.022 } },
            vertexShader: VERT,
            fragmentShader: 'void main(){ gl_FragColor = vec4(0.42, 0.29, 0.20, 1.); }',
            side: THREE.BackSide,
          }),
        );
        const yawG = new THREE.Group();
        yawG.add(body, line);
        yawG.position.y = 1;
        const tilt = new THREE.Group();
        tilt.rotation.x = -0.62;
        tilt.add(yawG);
        scene.add(tilt);
        // 물뿌리개
        const lam = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c });
        const can = new THREE.Group();
        can.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.32, 14), lam(0x9cc9a8)));
        const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.38, 8), lam(0x7fb08c));
        spout.rotation.z = -1;
        spout.position.set(0.22, 0.06, 0);
        can.add(spout);
        can.position.set(-0.86, -0.05, 0.45); // 물 줄 때 든 오른손 자리
        yawG.add(can);

        let yaw = 0;
        let last = 0;
        let faceNow = -1;
        const t0 = performance.now();
        const draw = (now: number): void => {
          const L = live.current;
          const t = (now - t0) / 1000;
          const at = (now - L.since) / 1000;
          const { p, yaw: want, face, can: canK } = poseOf(L.act, t, at, L.dir, L.mood, L.pick);
          for (const [k, v] of Object.entries(p)) {
            const u = U[k];
            u.value = still ? v : (u.value as number) + (v - (u.value as number)) * 0.35;
          }
          let dy = want - yaw;
          while (dy > Math.PI) dy -= 2 * Math.PI;
          while (dy < -Math.PI) dy += 2 * Math.PI;
          yaw += still ? dy : dy * 0.25;
          yawG.rotation.y = yaw;
          can.visible = canK > 0.05;
          can.rotation.z = -0.5 * canK;
          if (face !== faceNow) {
            faceNow = face;
            U.tF.value = faces[face];
          }
          renderer.render(scene, cam);
        };
        const loop = (now: number): void => {
          if (stop) return;
          raf = requestAnimationFrame(loop);
          if (document.hidden || now - last < 1000 / FPS) return;
          last = now;
          draw(now);
        };
        if (still) {
          kick.current = () => draw(performance.now());
          draw(performance.now());
        } else raf = requestAnimationFrame(loop);
        el.dataset.ready = '1';
      })
      .catch(() => {
        if (!stop) onFail();
      });

    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      kick.current = () => {};
      renderer.dispose();
    };
    // 한 번만 만든다 — 동작·방향·기분은 live 로 넘긴다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvas} className="farm-tiger-3d" data-testid="farm-tiger-3d" aria-hidden="true" />;
}
