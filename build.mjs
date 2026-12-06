// Minify the two apps into dist/ (sources stay readable).  Usage: node build.mjs   (needs: npm i esbuild)
import {transformSync} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'fs';
for (const d of ['generator','paragami2']) {
  let h = readFileSync(`${d}/index.html`, 'utf8');
  h = h.replace(/<style>([\s\S]*?)<\/style>/g, (_, c) => `<style>${transformSync(c, {loader:'css', minify:true}).code.trim()}</style>`);
  // the engine is shipped to a worker as text: its top-level names must stay (user scripts call them); the app script is wrapped so its own names can shrink
  h = h.replace(/(<script(?: type="text\/plain" id="engine")?>)([\s\S]*?)(<\/script>)/g, (_, a, c, z) =>
    a + transformSync(c, {minify:true, target:'es2020', legalComments:'none', ...(c.length > 50000 && !a.includes('engine') ? {format:'iife'} : {})}).code.trim() + z);
  h = h.replace(/<!--[\s\S]*?-->/g, '').replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n');
  mkdirSync(`dist/${d}`, {recursive:true});
  writeFileSync(`dist/${d}/index.html`, h);
  console.log(d, readFileSync(`${d}/index.html`).length, '->', h.length);
}
