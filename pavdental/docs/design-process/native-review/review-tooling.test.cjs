const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
for (const name of ['home-entry.template.cjs', 'registration-entry.template.cjs']) {
  test(`${name}: intercepts only the exact synthetic origin`, async () => {
    const forwarded = [];
    const store = { getState: () => ({ setAuth() {} }) };
    const context = { URL, Response, Map, console, global: { fetch: async input => { forwarded.push(String(input)); return 'forwarded'; } }, require: id => {
      if (id === 'expo-secure-store') return {};
      if (id === '@react-native-async-storage/async-storage') return { default: { getItem: async () => null } };
      if (id.includes('auth-store')) return { useAuthStore: store };
      return {};
    } };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, name), 'utf8'), context);
    const response = await context.global.fetch('https://example.test/api/services');
    assert.equal(response.status, 200);
    assert.ok(Array.isArray(await response.json()));
    for (const url of ['https://example.test.attacker.invalid/api/services', 'https://example.test@attacker.invalid/api/services', 'http://example.test/api/services', 'https://example.test:444/api/services', '/relative']) {
      assert.equal(await context.global.fetch(url), 'forwarded');
    }
    assert.equal(forwarded.length, 5);
    assert.equal(await context.global.fetch('https://example.test:443/api/services').then(r => r.status), 200);
  });
}
class Node {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = { setProperty() {} }; this.value = ''; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  scrollTo() {}
  showModal() { this.open = true; }
  close() { this.open = false; }
  getContext() { return { drawImage() {} }; }
  toBlob(callback, type) { callback(new Blob(['synthetic decoded pixels'], { type })); }
}
test('registration review renders safely, navigates and rasterizes uploads', async () => {
  const nodes = new Map();
  const document = { createElement: tag => new Node(tag), getElementById: id => {
    if (!nodes.has(id)) nodes.set(id, new Node('div'));
    return nodes.get(id);
  } };
  const page = fs.readFileSync(path.join(__dirname, '../../visual-review/registration-2026-11-29/index.html'), 'utf8');
  const script = page.match(/<script>([\s\S]*?)<\/script>/i)[1];
  assert.doesNotMatch(script, /\.innerHTML\s*=/);
  const context = vm.createContext({ document, URL, createImageBitmap: async () => ({width:20,height:30,close(){}}), requestAnimationFrame: callback => callback() });
  vm.runInContext(script, context);
  const grid = nodes.get('grid');
  assert.equal(grid.children.length, 28);
  assert.equal(nodes.get('reference').children.length, 35);
  assert.match(grid.children[0].children[0].textContent, /Email/);
  vm.runInContext("globalThis.probe = element('p', '', '<img src=x onerror=alert(1)>')", context);
  assert.equal(context.probe.textContent, '<img src=x onerror=alert(1)>');
  assert.equal(context.probe.children.length, 0);
  nodes.get('grid').onclick({ target: { closest: () => ({ dataset: { index: '1' } }) } });
  assert.equal(nodes.get('viewer').open, true);
  assert.match(nodes.get('current').src, /registration-email\.png/);
  nodes.get('next').onclick();
  assert.match(nodes.get('current').src, /registration-name\.png/);
  nodes.get('reference').onchange({ target: { value: '23' } });
  assert.equal(nodes.get('ref').src, 'references/reg-23.webp');
  nodes.get('reference').onchange({ target: { value: '<script>alert(1)</script>' } });
  assert.equal(nodes.get('ref').src, 'references/reg-23.webp');
  const beforeUpload = nodes.get('ref').src;
  await nodes.get('upload').onchange({target:{files:[{type:'image/svg+xml',name:'unsupported.svg'}]}});
  assert.equal(nodes.get('ref').src, beforeUpload);
  await nodes.get('upload').onchange({target:{files:[{type:'image/png',name:'<b>reference</b>.png'}]}});
  assert.match(nodes.get('ref').src, /^blob:/);
  assert.equal(nodes.get('refLabel').textContent, '<b>reference</b>.png');
  assert.equal((await fetch(nodes.get('ref').src)).headers.get('content-type'), 'image/png');
  URL.revokeObjectURL(nodes.get('ref').src);
  nodes.get('close').onclick();
  assert.equal(nodes.get('viewer').open, false);
});
