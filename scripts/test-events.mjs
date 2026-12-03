// Actual event actions and rendered cards, with external services isolated.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { PGlite } from '@electric-sql/pglite';

function load(file, imports = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (!(name in imports)) throw new Error(`Unexpected import ${name} in ${file}`);
    return imports[name];
  }, m, m.exports);
  return m.exports;
}
const helpers = load('src/lib/events.ts');
assert.equal(helpers.eventDatetimeLocal('2026-12-05T00:00:00Z'), '2026-12-04T19:00');
assert.equal(helpers.eventDateToIso('2026-12-04T19:00'), '2026-12-05T00:00:00.000Z');
assert.equal(helpers.eventDateToIso('2026-01-01T00:00'), '2026-01-01T05:00:00.000Z');
for (const invalid of ['2026-02-30T19:00', '2026-13-01T19:00', '2026-12-04T24:00', '2026-12-04', 'garbage', '2026-12-04T19:00Z']) assert.equal(helpers.eventDateToIso(invalid), null);
console.log('PASS: Jamaica evening and midnight round-trip across UTC dates; invalid calendar values are refused');

let admin = true, writes = [], invalidations = [], dbError = null;
const query = { insert(payload) { writes.push({kind:'insert',payload}); return Promise.resolve({error:dbError}); }, update(payload) { return {eq(field,id) {writes.push({kind:'update',payload,field,id});return Promise.resolve({error:dbError});}}; }, delete() {return {eq(field,id) {writes.push({kind:'delete',field,id});return Promise.resolve({error:dbError});}};} };
const actions = load('src/app/admin/events/actions.ts', {
  '@/lib/events':helpers,
  '@/lib/public-cache':{invalidatePublicCatalog:kind=>invalidations.push(kind)},
  'next/cache':{revalidatePath:path=>invalidations.push(path)},
  'next/navigation':{redirect:path=>{throw new Error(`redirect:${path}`);}},
  '@/lib/supabase/server':{createServiceClient:()=>({from:table=>{assert.equal(table,'events');return query;}})},
  '@/lib/auth':{requireAdmin:async()=>{if(!admin)throw new Error('Forbidden');}},
});
const form = extra => {const f=new FormData();for(const[k,v]of Object.entries({title:'Fixture birthday',event_date:'2026-12-04T19:00',description:'Admission: Buy out the bar.\nMenu: pizza.',type:'other',is_public:'true',...extra}))f.set(k,v);return f;};
async function invoke(action,data) {try{return await action(null,data);}catch(e){if(e.message==='redirect:/admin/events')return null;throw e;}}
function reset(){writes=[];invalidations=[];}
await invoke(actions.createEvent,form({image_url:' /events/fixture.png ',image_alt:' Cartoon guest '}));
assert.equal(writes[0].payload.image_url,'/events/fixture.png');assert.equal(writes[0].payload.image_alt,'Cartoon guest');assert.equal(writes[0].payload.event_date,'2026-12-05T00:00:00.000Z');assert.ok(invalidations.includes('event'));
assert.equal(writes[0].payload.description,'Admission: Buy out the bar.\nMenu: pizza.');
reset();await invoke(actions.createEvent,form({image_url:'https://fixture.supabase.co/storage/v1/object/public/public-media/event.png',end_date:'2026-12-05T01:00'}));
assert.equal(writes[0].payload.end_date,'2026-12-05T06:00:00.000Z');
reset();await invoke(actions.createEvent,form({}));assert.equal(writes[0].payload.image_url,null);
reset();await invoke(actions.updateEvent,form({id:'fixture-id',image_url:'',image_alt:''}));assert.equal(writes[0].id,'fixture-id');assert.equal(writes[0].payload.image_url,null);assert.equal(writes[0].payload.image_alt,null);
reset();await invoke(actions.updateEvent,form({id:'fixture-id'}));assert.equal(Object.hasOwn(writes[0].payload,'image_url'),false,'an older form must preserve saved artwork');
console.log('PASS: create/update save artwork, plain text and Jamaica instants, allow clearing, preserve artwork from older forms and invalidate public events');

for (const image_url of ['javascript:alert(1)','data:image/png;base64,abc','//evil.invalid/event.png','/events/../secret.png','/events/%2e%2e/secret.png','/events/fixture.svg','/elsewhere/test.png','https://evil.invalid/event.png','https://fixture.supabase.co.evil.invalid/storage/v1/object/public/a.png','https://fixture.supabase.co/storage/v1/object/private/a.png','https://user:pass@fixture.supabase.co/storage/v1/object/public/a.png','https://fixture.supabase.co:444/storage/v1/object/public/a.png']) {
  reset();const result=await invoke(actions.createEvent,form({image_url}));assert.match(result.error,/image/i,image_url);assert.deepEqual(writes,[]);
}
for (const extra of [{event_date:'2026-02-30T19:00'},{event_date:''},{end_date:'bad'},{end_date:'2026-12-04T18:00'},{tickets_url:'javascript:alert(1)'},{title:''}]) {
  reset();const result=await invoke(actions.createEvent,form(extra));assert.ok(result.error,JSON.stringify(extra));assert.deepEqual(writes,[]);
}
admin=false;
for (const action of [actions.createEvent,actions.updateEvent]) {reset();await assert.rejects(()=>invoke(action,form({id:'fixture-id'})),/Forbidden/);assert.deepEqual(writes,[]);}
reset();await assert.rejects(()=>actions.deleteEvent('fixture-id'),/Forbidden/);assert.deepEqual(writes,[]);admin=true;
reset();dbError={message:'fixture failure'};assert.match((await invoke(actions.createEvent,form({}))).error,/Failed to create/);assert.deepEqual(invalidations,[]);dbError=null;
console.log('PASS: unsafe image/ticket URLs, invalid dates and non-admin writes are refused; database failures do not claim success');

const Card = load('src/components/EventCard.tsx', {'react/jsx-runtime':jsxRuntime,'next/image':{default:props=>jsxRuntime.jsx('img',{src:props.src,alt:props.alt})},'next/link':{default:({children,...props})=>jsxRuntime.jsx('a',{...props,children})},'@/lib/events':helpers,'@/lib/sound-system':{buttonClasses:()=>''}}).default;
const event={id:'fixture-id',title:'Fixture birthday',type:'other',event_date:'2026-12-05T00:00:00Z',location:'Fixture venue',description:'Admission: Buy out the bar.\n<script>alert(1)</script>',tickets_url:null,image_url:'/events/fixture.png',image_alt:'Illustrated guest'};
let html=renderToStaticMarkup(jsxRuntime.jsx(Card,{event}));
assert.match(html,/Friday, December 4/);assert.match(html,/7:00 PM/);assert.match(html,/YAAD TIME/);assert.match(html,/Fixture venue/);assert.match(html,/Admission: Buy out the bar/);assert.match(html,/alt="Illustrated guest"/);assert.ok(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);
html=renderToStaticMarkup(jsxRuntime.jsx(Card,{event:{...event,image_url:null,image_alt:null,description:null}}));assert.ok(!html.includes('<img'));assert.match(html,/Fixture birthday/);
html=renderToStaticMarkup(jsxRuntime.jsx(Card,{event:{...event,image_url:'javascript:alert(1)',tickets_url:'javascript:alert(1)'}}));assert.ok(!html.includes('<img'));assert.ok(!html.includes('javascript:'));
console.log('PASS: cards render artwork, venue, menu text and Jamaica time; plain descriptions are escaped; no-image events and unsafe stored URLs remain safe');

// Apply the actual additive migration to an existing no-image event. Existing
// public/private read rules and the admin write boundary must remain intact.
const db = new PGlite();
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT COALESCE(current_setting('fixture.admin',true),'')='yes' $$;
  CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;`);
await db.exec(fs.readFileSync('supabase/migrations/20260606000003_events.sql','utf8'));
await db.exec(`INSERT INTO public.events(title,event_date,is_public) VALUES('Existing public fixture','2026-12-05T00:00Z',true),('Existing private fixture','2026-12-05T00:00Z',false);
  GRANT USAGE ON SCHEMA public TO anon,authenticated;
  GRANT SELECT,INSERT,UPDATE,DELETE ON public.events TO anon,authenticated;`);
await db.exec(fs.readFileSync('supabase/migrations/20261203000001_event_artwork.sql','utf8'));
assert.equal((await db.query('SELECT count(*)::int AS n FROM public.events WHERE image_url IS NULL AND image_alt IS NULL')).rows[0].n,2);
await db.exec('SET ROLE anon');
assert.deepEqual((await db.query('SELECT title FROM public.events')).rows.map(r=>r.title),['Existing public fixture']);
await assert.rejects(()=>db.exec(`INSERT INTO public.events(title,event_date) VALUES('Unauthorized','2026-12-05T00:00Z')`),/row-level security/i);
await db.exec('RESET ROLE; SET ROLE authenticated');
assert.deepEqual((await db.query('SELECT title FROM public.events')).rows.map(r=>r.title),['Existing public fixture']);
await db.exec("SELECT set_config('fixture.admin','yes',false)");
assert.equal((await db.query('SELECT count(*)::int AS n FROM public.events')).rows[0].n,2);
await db.exec("UPDATE public.events SET image_url='/events/fixture.png',image_alt='Cartoon fixture' WHERE is_public=true");
assert.equal((await db.query('SELECT image_url FROM public.events WHERE is_public=true')).rows[0].image_url,'/events/fixture.png');
await db.close();
console.log('PASS: additive migration preserves existing events, public/private read rules and admin-only artwork writes');
