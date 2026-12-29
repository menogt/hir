import { defineConfig } from 'vite';

/** src/ui/cloth.css has to win over the styles that the game's files bring along: see the note at its top */
const important = {
  postcssPlugin: 'cloth-important',
  Declaration(decl) {
    if (!/[\\/]cloth[\w-]*\.css$/.test(decl.source?.input.file || '') || decl.important) return;
    if (['font-face', 'keyframes'].includes(decl.parent.name)) return;
    decl.important = true;
  }
};

export default defineConfig({
  base: './',
  css: { postcss: { plugins: [important] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three-vendor';
          }
        }
      }
    }
  }
});
