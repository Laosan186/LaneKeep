// Run with node --test tests/activation.cjs. No router or RPC service is needed.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function fixture(language) {
  let modal;
  const ui = {
    showModal(title, content) { modal = { title, content }; },
    hideModal() { modal = undefined; }
  };
  const env = {
    document: { body: { dataset: { page: 'admin-services-lanekeep-nodes' } } },
    ui, request: {}, baseclass: { extend: x => x },
    lk: { language, text: x => x, mode: x => x },
    rpc: { declare: () => () => { throw new Error('Unexpected RPC'); } },
    foundation: { modal: (ui, title, content) => ui.showModal(title, content) },
    E(tag, attrs = {}, children) {
      // A boolean HTML attribute disables a button even when its value is "false".
      return { tag, attrs, children, disabled: attrs.disabled != null };
    }
  };
  function load(name) {
    const file = path.join(__dirname, '../root/www/luci-static/resources', name);
    return Function(...Object.keys(env), fs.readFileSync(file, 'utf8'))(...Object.values(env));
  }
  return { panel: load('lanekeep.js'), activation: load('lanekeep/activation.js'), modal: () => modal };
}

test('only a disabled instance without a default has a disabled action', () => {
  for (const enabled of [false, true]) {
    for (const default_node of ['', 'demo']) {
      const { activation, modal } = fixture('zh');
      const button = activation.render({ lifecycle: { enabled }, default_node }).children.at(-1);
      assert.equal(button.disabled, !enabled && !default_node);
      if (!button.disabled) {
        button.attrs.click();
        assert.equal(modal().content.at(-1).children.at(-1).children, enabled ? '确认停用' : '确认启用');
      }
    }
  }
});

function review(change_kind, impact, lang = 'zh') {
  const { panel, modal } = fixture(lang);
  panel.confirmValidated({ ok: true, draft_id: 'demo', change_kind, impact, summary: {} }, null, 'demo');
  return modal();
}

test('saving a default while inactive is distinct from a restart', () => {
  for (const lang of ['en', 'zh']) {
    const m = review('rules', { enabled: false, restart_required: false }, lang);
    assert.equal(m.title, '校验通过，请确认影响');
    assert.equal(m.content.at(-1).children.at(-1).children, lang === 'en' ? 'Confirm save' : '确认保存');
    assert.match(JSON.stringify(m.content), lang === 'en' ? /only saves/ : /仅保存设置/);
  }
  const m = review('rules', { enabled: true, restart_required: true });
  assert.match(JSON.stringify(m.content), /确认重启核心并应用/);
  for (const kind of ['members', 'metadata']) {
    assert.equal(review(kind, { enabled: true, restart_required: false }).title, '校验通过，请确认影响');
  }
});

test('incomplete or contradictory impact cannot be confirmed', () => {
  for (const impact of [undefined, {}, { restart_required: false },
    { enabled: true, restart_required: false }, { enabled: false, restart_required: true },
    { enabled: 'false', restart_required: false }, { enabled: false, restart_required: 0 }]) {
    assert.equal(review('rules', impact).title, '操作未完成');
  }
  assert.equal(review('members', { enabled: true, restart_required: true }).title, '操作未完成');
});
