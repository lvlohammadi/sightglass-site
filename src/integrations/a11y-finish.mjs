// Small accessibility finishes applied to the built HTML:
//  - every <pre> and every content <table> can be reached with the keyboard, so a
//    sideways-scrolling code block or table can be scrolled without a mouse (WCAG 2.1.1);
//  - the search button's visible shortcut hint is hidden from assistive technology, so the
//    button's accessible name ("Search") matches its visible label (WCAG 2.5.3); the
//    shortcut is still announced through aria-keyshortcuts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

export default function a11yFinish() {
  return {
    name: 'sightglass-a11y-finish',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        let n = 0;
        for (const file of walk(root).filter((f) => f.endsWith('.html'))) {
          const before = fs.readFileSync(file, 'utf8');
          const after = before
            .replace(/<pre(?![^>]*\btabindex=)([\s>])/g, '<pre tabindex="0"$1')
            .replace(/<table(?![^>]*\btabindex=)([\s>])/g, '<table tabindex="0"$1')
            .replace(/<kbd class="sl-hidden md:sl-flex"/g, '<kbd aria-hidden="true" class="sl-hidden md:sl-flex"');
          if (after !== before) { fs.writeFileSync(file, after); n++; }
        }
        console.log(`a11y finish: ${n} pages updated`);
      },
    },
  };
}
