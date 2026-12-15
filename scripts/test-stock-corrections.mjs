// Exercise the real admin action against an isolated service boundary.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(file, imports) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in imports, 'Unexpected import ' + name);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}

const bar = 'flames', id = 'gin';
let stock = { id, business_id: bar, name: 'Gin', stock_quantity: 5, updated_at: 'v1', bottle_parent_id: null };
let failure = false, admin = true;
const writes = [];
function query() {
  const match = {};
  let update;
  return {
    eq(key, value) { match[key] = value; return this; },
    is(key, value) { match[key] = value; return this; },
    update(change) { update = change; return this; },
    select() { return this; },
    async maybeSingle() {
      if (failure) return { data: null, error: { message: 'unavailable' } };
      if (!Object.entries(match).every(([key, value]) => stock[key] === value)) return { data: null, error: null };
      writes.push(update);
      stock = { ...stock, ...update, updated_at: 'v' + (writes.length + 1) };
      return { data: stock, error: null };
    },
  };
}
const actions = load('src/app/admin/bar/inventory/actions.ts', {
  'next/cache': { revalidatePath() {} },
  '@/lib/auth': { requireAdmin() { if (!admin) throw Error('Forbidden'); } },
  '@/lib/supabase/server': { createServiceClient: () => ({ from: query }) },
  '@/lib/bar/inventory': {},
});
function submit(qty, version = stock.updated_at, business = bar) {
  const form = new FormData();
  form.set('qty', qty);
  return actions.updateStock(business, id, version, null, form);
}
failure = true;
assert.match((await submit('3')).error, /confirm|save/i);
assert.equal(stock.stock_quantity, 5);
failure = false;
assert.match((await submit('3')).ok, /3/);
assert.equal(stock.stock_quantity, 3);
assert.match((await submit('10', 'v1')).error, /changed|refresh/i);
assert.equal(stock.stock_quantity, 3);
assert.ok((await submit('8', stock.updated_at, 'other-bar')).error);
for (const qty of ['', '4.7', '3units', '-1', '2147483648']) assert.ok((await submit(qty)).error);
assert.equal(writes.length, 1);
stock.stock_quantity = null;
assert.ok((await submit('0')).ok);
assert.equal(stock.stock_quantity, 0);
stock.bottle_parent_id = 'shot-pool';
assert.ok((await submit('7')).error);
admin = false;
await assert.rejects(submit('4'), /Forbidden/);
console.log('PASS: confirmed correction, failed save, changed item, bar scope, validation, untracked stock and pooled items');

// Render each actual server page with a broken or empty database response.
const business = { id: bar, name: 'Flames Lounge', dayEndHour: 5 };
let badTable, rows = {};
const pageClient = {
  from(table) {
    const chain = { then(resolve) {
      resolve(badTable === table ? { data: null, error: { message: 'offline' } } : { data: rows[table] ?? [], error: null });
    } };
    for (const op of ['select', 'eq', 'order', 'gte', 'lt', 'in']) chain[op] = () => chain;
    return chain;
  },
};
const placeholder = () => null;
const pageMocks = {
  'react/jsx-runtime': jsx, 
  '@/lib/supabase/server': { createServiceClient: () => pageClient },
  '@/lib/business': { requireBarAccess: async () => ({ business }), getAdminBar: async () => ({ business, bars: [business] }) },
  '@/lib/bar/pos': { SECTION_ORDER: ['spirits'], SECTION_LABELS: { spirits: 'Spirits' }, resolveSection: () => 'spirits', formatJmd: String, marginPct: () => null },
  '@/lib/trading-day': { currentTradingDate: () => '2026-12-10', periodBounds: () => ({ start: new Date(0), end: new Date(10) }) },
  '@/lib/business-choice': { adminBarHref: path => path }, './actions': actions,
  'next/link': { default: placeholder }, '@/components/AdminBarPicker': { default: placeholder },
  '@/components/InventoryAddRow': { default: placeholder }, './StockCountForm': { default: placeholder },
  '@/app/admin/bar/items/DeleteMenuItemButton': { default: placeholder },
};
const staffPage = load('src/app/bar/inventory/page.tsx', pageMocks).default;
const managerPage = load('src/app/admin/bar/inventory/page.tsx', pageMocks).default;
const view = async page => renderToStaticMarkup(await page({ searchParams: Promise.resolve({}) }));
badTable = 'pos_items';
for (const page of [staffPage, managerPage]) {
  const html = await view(page);
  assert.match(html, /could not load.*inventory/i);
  assert.match(html, /role="alert"/);
}
for (const broken of ['pos_tabs', 'pos_tab_items']) {
  badTable = broken;
  rows = { pos_tabs: [{ id: 'paid' }], pos_items: [{ ...stock, name: 'Test rum' }] };
  const html = await view(managerPage);
  assert.match(html, /Test rum/);
  assert.match(html, /could not load.*sold today/i);
  assert.match(html, /Unavailable/);
}
badTable = null;
rows = {};
for (const page of [staffPage, managerPage]) assert.doesNotMatch(await view(page), /role="alert"/);
console.log('PASS: failed inventory reads, both sales-count errors, partial availability and valid empty lists');
