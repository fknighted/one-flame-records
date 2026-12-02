// Real server actions + business-access helpers; external services are isolated.
// This tests the two-browser-tab failure without creating live transactions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { randomUUID } from 'node:crypto';
import * as jsxRuntime from 'react/jsx-runtime';

function load(file, imports = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (!(name in imports)) throw new Error(`Unexpected import ${name} in ${file}`);
    return imports[name];
  }, m, m.exports);
  return m.exports;
}
const FLAMES = 'b0000000-0000-4000-8000-000000000001';
const FOLA = 'b0000000-0000-4000-8000-000000000002';
const SALON = 'b0000000-0000-4000-8000-000000000003';
const rows = [[FLAMES, 'Flames Lounge', 'bar', true, 5], [FOLA, 'Fola Village Bar', 'bar', false, 5], [SALON, 'Petttrice Hair Care', 'salon', false, 0]]
  .map(([id, name, kind, allows_gaming, day_end_hour], sort_order) => ({ id, name, slug: name, kind, allows_gaming, day_end_hour, sort_order, accent_color: '#000000' }));
let user = 'fixture-bartender', role = 'bartender', assigned = [FLAMES, FOLA], remembered = FLAMES;
let writes = [], rpcCalls = [];
function query(table) {
  const filters = {}; let method = 'select', payload;
  function data() {
    if (table === 'profiles') return [{ role, is_bartender: false }];
    if (table === 'businesses') return rows;
    if (table === 'business_staff') return assigned.map(business_id => ({ user_id: user, business_id, job: 'bar_staff', is_active: true }));
    return [];
  }
  const q = {
    select() { return q; }, eq(k, v) { filters[k] = v; return q; }, order() { return q; },
    in() { return q; }, is() { return q; }, gte() { return q; }, lt() { return q; },
    insert(p) { method = 'insert'; payload = p; return q; },
    single: async () => ({ data: data()[0] ?? null, error: null }),
    maybeSingle: async () => ({ data: data()[0] ?? null, error: null }),
    then(resolve, reject) { return Promise.resolve(method === 'select' ? { data: data(), error: null } : (writes.push({table, method, payload, filters}), {error:null})).then(resolve, reject); },
  };
  return q;
}
const service = { from: query, rpc: async (name, args) => { rpcCalls.push({name,args}); return {data:randomUUID(), error:null}; } };
const server = {
  createServiceClient: () => service,
  createClient: async () => ({auth:{getUser:async()=>({data:{user:user?{id:user}:null}})}}),
};
const navigation = {redirect(path) {throw new Error(`redirect:${path}`);} };
const choice = load('src/lib/business-choice.ts');
const business = load('src/lib/business.ts', {
  'next/headers':{cookies:async()=>({get:()=>remembered?{value:remembered}:undefined})},
  'next/navigation':navigation, '@/lib/supabase/server':server,
  '@/lib/auth':{requireAdmin:async()=>{if(role!=='admin')throw new Error('Forbidden');}},
  '@/lib/business-choice':choice,
});
const common = {'@/lib/business':business,'@/lib/supabase/server':server,'next/navigation':navigation,'next/cache':{revalidatePath(){}}};
const newTab = load('src/app/bar/tabs/new/actions.ts',common);
const form = fields => {const f=new FormData(); for(const[k,v]of Object.entries(fields))f.set(k,v); return f;};
const tabForm = () => form({name:'Fixture customer',request_id:randomUUID()});

// A submitted page must be bound to the business it displayed, not a new
// selection made by another browser tab while that page remains open.
remembered = FOLA;
let result;
try { result = await newTab.openTab.bind(null,FLAMES)(null,tabForm()); }
catch(error) { if(!error.message.startsWith('redirect:'))throw error; }
assert.equal(rpcCalls.length,0,'stale Flames new-tab form must not create a tab at Fola');
assert.match(result?.error??'',/bar.*changed|switch|refresh/i);
console.log('PASS: stale Flames new-tab form is refused before any write after switching to Fola');

const day = load('src/lib/trading-day.ts');
const cash = load('src/lib/cash.ts');
const salon = load('src/lib/salon.ts');
const cashServer = load('src/lib/cash-server.ts', {'@/lib/supabase/server':server,'@/lib/cash':cash,'@/lib/salon':salon,'@/lib/trading-day':day});
const barCash = load('src/app/bar/cash/actions.ts',{...common,'@/lib/cash-server':cashServer});
const regulars = load('src/app/bar/regulars/actions.ts',common);
const sessions = load('src/app/bar/sessions/actions.ts',common);
const today = day.currentTradingDate(5);
const operations = [
  ['new customer tab',newTab.openTab,()=>tabForm(),'bar_open_tab'],
  ['opening float',barCash.barOpenCashDay,()=>form({request_id:randomUUID(),trading_date:today,amount:'5000'}),'cash_open_day'],
  ['cash expense',barCash.barRecordCashMovement,()=>form({request_id:randomUUID(),trading_date:today,kind:'expense',amount:'400',reason:'Fixture ice'}),'cash_record_movement'],
  ['closing count',barCash.barCountCashDay,()=>form({request_id:randomUUID(),trading_date:today,amount:'4000'}),'cash_count_day'],
  ['new regular',regulars.createRegular,()=>form({name:'Fixture regular'}),null],
  ['start game session',sessions.startSession,()=>form({duration_type:'one_hour'}),null],
];
const clearWrites = () => {writes=[];rpcCalls=[];};
async function invoke(action,displayed,data) {
  try {return await action.bind(null,displayed)(null,data);}
  catch(error) {if(error.message.startsWith('redirect:/bar/tabs/'))return null;throw error;}
}
for (const [displayed,selected] of [[FLAMES,FOLA],[FOLA,FLAMES]]) {
  for (const [label,action,fields] of operations) {
    assigned=[FLAMES,FOLA]; remembered=selected; clearWrites();
    const stale = await invoke(action,displayed,fields());
    assert.match(stale?.error??'',/selected bar has changed/i,`${label}: stale ${displayed} form refused`);
    assert.deepEqual([writes,rpcCalls],[[],[]],`${label}: changed bar never reaches a write`);
  }
}
console.log('PASS: both bar-switch directions refuse stale tab, float, expense, count, regular and game forms without writes');

for (const selected of [FLAMES,FOLA]) {
  assigned=[FLAMES,FOLA]; remembered=selected;
  for (const [label,action,fields,rpc] of operations) {
    clearWrites(); const data=fields(); data.set('business_id',selected===FLAMES?FOLA:FLAMES);
    const result=await invoke(action,selected,data);
    if(label==='start game session'&&selected===FOLA) {
      assert.match(result.error,/Gaming is not offered/); assert.deepEqual([writes,rpcCalls],[[],[]]); continue;
    }
    assert.equal(result?.error,undefined,`${label}: normal bound form works`);
    if(rpc) {
      assert.equal(rpcCalls[0].name,rpc);
      assert.equal(rpcCalls[0].args.p_business,selected,`${label}: ignores forged hidden business field`);
      assert.equal(rpcCalls[0].args.p_request_id,data.get('request_id'),`${label}: preserves duplicate prevention identity`);
    } else assert.equal(writes[0].payload.business_id,selected,`${label}: saves to displayed business`);
  }
}
console.log('PASS: unchanged forms save to their bound bar, ignore forged hidden IDs, retain request identity, and still refuse Fola gaming');

for(const [label,action,fields] of operations) {
  for(const expected of [undefined,null,'',{},'not-a-business']) {
    clearWrites(); const result=await invoke(action,expected,fields());
    assert.match(result.error,/Refresh this page/);assert.deepEqual([writes,rpcCalls],[[],[]],`${label}: invalid or missing bound ID refuses`);
  }
  clearWrites();
  const oldForm=await action(null,fields());
  assert.match(oldForm.error,/Refresh this page/);assert.deepEqual([writes,rpcCalls],[[],[]],`${label}: old unbound action call is safe`);
  for(const expected of [SALON,'b0000000-0000-4000-8000-000000000099']) {
    clearWrites();await assert.rejects(()=>invoke(action,expected,fields()),/Forbidden/);assert.deepEqual([writes,rpcCalls],[[],[]]);
  }
  assigned=[FOLA];remembered=FLAMES;clearWrites();
  await assert.rejects(()=>invoke(action,FLAMES,fields()),/Forbidden/,`${label}: access revoked since render`);
  assert.deepEqual([writes,rpcCalls],[[],[]],`${label}: never silently falls back to remaining Fola access`);
  assigned=[FLAMES,FOLA];remembered=undefined;clearWrites();
  assert.match((await invoke(action,FLAMES,fields())).error,/selected bar has changed/i);
  assert.deepEqual([writes,rpcCalls],[[],[]],`${label}: missing selection refuses`);
  remembered=FLAMES;user=null;clearWrites();
  await assert.rejects(()=>invoke(action,FLAMES,fields()),/Unauthorized/);assert.deepEqual([writes,rpcCalls],[[],[]]);user='fixture-bartender';
}
console.log('PASS: missing/invalid/unbound IDs, forged businesses, removed access, no selection and signed-out calls cannot write');

assigned=[FLAMES,FOLA];remembered=FLAMES;
const retryId=randomUUID();const retryForm=()=>form({name:'Fixture retry',request_id:retryId});
clearWrites();await invoke(newTab.openTab,FLAMES,retryForm());await invoke(newTab.openTab,FLAMES,retryForm());
assert.deepEqual(rpcCalls.map(c=>[c.args.p_request_id,c.args.p_business]),[[retryId,FLAMES],[retryId,FLAMES]],'retries preserve database receipt identity and bound business');
console.log('PASS: repeated submissions preserve the same request ID and bar for existing database duplicate prevention');

// Follow the actual server-rendered action props, rather than only calling
// a manually bound action. This catches a page accidentally omitting its bar.
const Form = () => null;
const commonPage = {...common,'react/jsx-runtime':jsxRuntime};
const openPage = load('src/app/bar/tabs/new/page.tsx',{...commonPage,'./actions':newTab,'./OpenTabForm':{default:Form}});
const regularPage = load('src/app/bar/regulars/page.tsx',{...commonPage,'./actions':regulars,'./RegularsClient':{default:Form}});
const cashPage = load('src/app/bar/cash/page.tsx',{...commonPage,'./actions':barCash,'@/lib/cash-data':{getCashDay:async()=>({})},'@/lib/trading-day':day,'@/components/CashDrawer':{default:Form}});
const sessionPage = load('src/app/bar/sessions/page.tsx',{...commonPage,'./actions':sessions,'@/lib/trading-day':day,'@/lib/bar/pos':{jamaicaTime:()=>''},'./StartSessionForm':{default:Form},'./EndSessionButton':{default:()=>null},'./SessionTimer':{default:()=>null}});
function findForm(element) {
  if(!element||typeof element!=='object')return null;
  if(element.type===Form)return element;
  for(const child of [].concat(element.props?.children??[])) { const found=findForm(child);if(found)return found; }
  return null;
}
assigned=[FLAMES,FOLA];remembered=FLAMES;
const renderedNew=findForm(await openPage.default());
const renderedRegular=findForm(await regularPage.default());
const renderedCash=findForm(await cashPage.default({searchParams:Promise.resolve({})}));
const renderedGame=findForm(await sessionPage.default());
assert.ok(renderedNew&&renderedRegular&&renderedCash&&renderedGame,'each real server page renders its form');
remembered=FOLA;
const submittedForms=[
 ['new tab',renderedNew.props.action,tabForm()],
 ['regular',renderedRegular.props.createAction,form({name:'Fixture regular'})],
 ['cash opening',renderedCash.props.actions.open,operations[1][2]()],
 ['cash expense',renderedCash.props.actions.move,operations[2][2]()],
 ['cash closing',renderedCash.props.actions.count,operations[3][2]()],
 ['game',renderedGame.props.action,operations[5][2]()],
];
for(const[label,action,data]of submittedForms) {
 clearWrites();assert.match((await action(null,data)).error,/selected bar has changed/i,`${label}: rendered action stays bound to Flames`);
 assert.deepEqual([writes,rpcCalls],[[],[]]);
}
console.log('PASS: actual new-tab, regular, cash and game server pages bind their displayed bar and refuse another-tab switches');
