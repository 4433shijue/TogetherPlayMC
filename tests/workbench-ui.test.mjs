import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = file => fs.readFile(new URL(file, root), 'utf8');

test('workbench keeps model selection scrollable and five primary destinations', async () => {
  const [html, app, css] = await Promise.all([read('web/index.html'), read('web/app.js'), read('web/style.css')]);
  assert.match(html, /id="model-menu" class="model-menu"/);
  assert.doesNotMatch(html, /id="model"[^>]*list="model-list"/);
  assert.deepEqual([...html.matchAll(/data-section="([^"]+)"/g)].map(m=>m[1]),['play','roles','memory','goals','connect']);
  assert.doesNotMatch(html,/旧版操作伙伴|原版能力进度|id="(?:practice|play-mode|skin-file|role-autonomy|prepare)"/);
  assert.doesNotMatch(app,/\/api\/(?:practice|companion\/mode|household|plans|launch)/);
  assert.match(app, /modelOptions/);
  assert.match(app, /ArrowDown/);
  assert.match(app, /organizeNavigation/);
  assert.match(css, /\.model-menu[^{]*\{[^}]*max-height:360px[^}]*overflow-y:auto/);
  assert.match(css, /#tabs[^{]*\{/);
});
