import { defineConfig } from 'vite';

// GitHub Pages 주소는 https://<계정>.github.io/wolyoung/ 이라서 base를 저장소 이름에 맞춘다.
// 빌드·미리보기는 /wolyoung/, 개발 서버(npm run dev)는 '/' 그대로 쓴다.
/** 그림 파일을 화면(index.html)에 적어 둔다 → 한가할 때 미리 받고, 홈 화면 앱(sw.js)이 담아 두어 인터넷 없이도 보인다 */
const listSprites = {
  name: 'list-sprites',
  transformIndexHtml: {
    order: 'post',
    handler: (html, ctx) => (ctx.filename.replace(/\\/g, '/').endsWith('2d/index.html') ? Object.keys(ctx.bundle ?? {}) : []).filter((f) => f.endsWith('.webp'))
      .map((f) => ({ tag: 'link', attrs: { rel: 'prefetch', as: 'image', href: `/wolyoung/${f}` }, injectTo: 'head' })),
  },
};

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/wolyoung/' : '/',
  plugins: [listSprites],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: { game3d: 'index.html', main: '2d/index.html' } }, // 기본 주소 = 3D 월영, /2d/ = 2D 월영 (예전 /3d/ 주소는 public/3d가 기본 주소로 보냄)
  },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
}));
