// Vite 가 그림 파일을 주소 문자열로 바꿔 준다(앱 안에 들어간다 — 웹에서 받지 않음)
declare module '*.png' {
  const src: string;
  export default src;
}
// `?inline` 은 파일을 data: 주소로 번들에 넣는다(3D 호랑이 모델 — fetch 없이 읽는다)
declare module '*?inline' {
  const src: string;
  export default src;
}
