// Run from the project root with Node 24. Everything stays in memory unless
// a test output directory is supplied. No network requests or hosted writes.
const assert=require('node:assert/strict');
const { DatabaseSync }=require('node:sqlite');
const ts=require('typescript'), fs=require('node:fs'), path=require('node:path');
const { PDFDocument,PDFName }=require('pdf-lib');
const db=new DatabaseSync(':memory:');
for(const file of fs.readdirSync('drizzle').filter(s=>s.endsWith('.sql')).sort())
  db.exec(fs.readFileSync('drizzle/'+file,'utf8'));
const DB={prepare(sql){
  const stmt=db.prepare(sql);let args=[];
  return {bind(...a){args=a;return this;},async run(){return {meta:stmt.run(...args)}},
    async first(key){const row=stmt.get(...args);return (key?row?.[key]:row)??null}};
}};
const files={};
function load(name) {
  if(name==='cloudflare:workers')return {env:{DB}};
  if(!name.startsWith('.') && !name.startsWith('@/'))return require(name);
  const file=name.startsWith('@/')?name.slice(2):'lib/'+name.replace(/^\.\//,'');
  if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
  if(files[file])return files[file];
  const src=fs.readFileSync(file+'.ts','utf8');
  const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}});
  const exports=files[file]={};
  new Function('exports','require',out.outputText)(exports,load);
  return exports;
}
const {initialState}=load('./seed'),{profile,githubUrl}=load('./profile');
const {GET}=load('@/app/api/resume/route');
const {resumeFields,buildResume}=load('./resume');
const {resumeData}=load('./resume-data');
const {practice}=load('./store');
let seq=0, failure=false, requests=0;
const ids=initialState().repos;
const sha=()=>String.fromCharCode(97+seq).repeat(40);
const stamp=()=>new Date(Date.now()-(10-seq)*60000).toISOString();
global.fetch=async url=>{
  requests++;
  if(failure)throw Error('Test outage');
  if(url==='https://leetcode.com/graphql/'){
    await new Promise(r=>setTimeout(r,25));
    return Response.json({data:{matchedUser:{username:'12Bn7TnlNV',submitStatsGlobal:{acSubmissionNum:
      ['All','Easy','Medium','Hard'].map((difficulty,i)=>({difficulty,count:[121+seq,83,38,seq][i]}))}}}});
  }
  const repo=ids.find(r=>url.startsWith(githubUrl+'/'+r.name));
  assert(repo);
  const root=githubUrl+'/'+repo.name;
  if(url===root)return new Response('<head><meta name="octolytics-dimension-repository_id" content="'+repo.githubId+'"></head>');
  assert.equal(url,root+'/commits/main.atom');
  return new Response('<feed><entry><link href="'+root+'/commit/'+sha()+'"/><updated>'+stamp()+'</updated><title>private@example.org</title></entry></feed>');
};
async function checkPDF(tag){
  const result=await GET();
  assert.equal(result.status,200);
  assert.equal(result.headers.get('content-type'),'application/pdf');
  assert.match(result.headers.get('cache-control'),/no-store/);
  assert.match(result.headers.get('content-disposition'),/attachment.*Deepak_Kankatte_Resume.pdf/);
  const pdf=Buffer.from(await result.arrayBuffer());
  const doc=await PDFDocument.load(pdf);
  assert.equal(doc.getPageCount(),1);
  const page=doc.getPage(0);
  const urls=page.node.Annots().asArray().map(ref=>doc.context.lookup(ref).get(PDFName.of('A')).get(PDFName.of('URI')).decodeText());
  assert(urls.every(url=>url.startsWith(githubUrl)||url===profile.linkedin||url.startsWith('https://deepak-kankatte.lenskart-vis-3085.chatgpt.site')));
  assert(!urls.some(x=>x.includes('@')));
  if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],tag+'.pdf'),pdf);
  return urls;
}
function expire(){
  db.exec("UPDATE refresh SET next_at=0,updated_at=0");
  const row=db.prepare("SELECT payload FROM refresh WHERE service='leetcode'").get();
  const obj=JSON.parse(row.payload);
  obj.checkedAt=new Date(Date.now()-45000).toISOString();
  db.prepare("UPDATE refresh SET payload=? WHERE service='leetcode'").run(JSON.stringify(obj));
}
(async()=>{
  const base=initialState();
  for(const r of base.repos)r.verifiedAt=new Date(Date.now()-60000).toISOString();
  db.prepare('INSERT INTO portfolio VALUES(1,1,?)').run(JSON.stringify(base));
  // A visitor can request the PDF while the homepage is refreshing.
  const [_,links]=await Promise.all([practice(),checkPDF('first')]);
  assert.equal(links.length,9);
  assert(links.includes(githubUrl+'/LensPilot-AI/commit/'+sha()));
  const req=requests;
  const data=await resumeData();
  assert.equal(requests,req);
  assert.equal(data.leetcode.total,121);
  assert.equal(data.version,1);
  seq=1;expire();
  const updated=await checkPDF('changed');
  assert(updated.includes(githubUrl+'/LensPilot-AI/commit/'+sha()));
  assert(!updated.some(x=>x.endsWith('a'.repeat(40))));
  const next=await resumeData();
  assert.equal(next.version,1);
  assert.equal(next.leetcode.hard,1);
  assert.equal(next.leetcode.total,122);
  assert.equal(resumeFields(data).work[0].updated,resumeFields(next).work[0].updated);
  failure=true;expire();
  const fallback=await checkPDF('fallback');
  assert.deepEqual(fallback,updated);
  base.repos[0].hidden=true;
  base.repos[1].approved=false;
  db.prepare('UPDATE portfolio SET version=2,payload=?').run(JSON.stringify(base));
  const privateLinks=await checkPDF('hidden');
  assert.equal(privateLinks.length,3);
  const guarded=structuredClone(next);
  guarded.repos[0].githubId=1;
  guarded.repos[1].verifiedAt='2020-01-01T00:00:00Z';
  guarded.leetcode.username='unrelated';
  const clean=resumeFields(guarded);
  assert.equal(clean.work.length,0);
  assert.equal(clean.progress,null);
  assert((await buildResume({...next,leetcode:{...next.leetcode,total:10042,easy:5000,medium:4000,hard:1042}})).length>0);

  // Features on both default branches reach the web and the PDF. Work with an
  // unchanged portfolio version, just as a quick download-triggered refresh does.
  base.repos[0].hidden=false;
  base.repos[1].approved=true;
  db.prepare('UPDATE portfolio SET version=3,payload=?').run(JSON.stringify(base));
  failure=false;
  const {snapshot}=load('./store');
  const {deriveFeatures,readmeFeatures}=load('./features');
  const {featureCopy}=load('./project-copy');
  const {GET:versionGET}=load('@/app/api/version/route');
  const {GET:publicGET}=load('@/app/api/public/route');
  const prevFetch=global.fetch;
  let title='feat(search): add voice search for frames';
  let title2='feat: export risk reports as CSV';
  let docs='## Features\n- **Batch scoring**: import orders\n## Roadmap\n- Mobile payments';
  global.fetch=async url=>{
    if(url.startsWith('https://raw.githubusercontent.com/')){
      assert(url.includes('/'+sha()+'/README.md'));
      return new Response(url.includes('return-risk-scorer')?docs:'## Roadmap\n- Facial recognition');
    }
    if(!url.endsWith('.atom'))return prevFetch(url);
    const root=url.split('/commits/')[0];
    const summary=url.includes('LensPilot-AI')?title:title2;
    return new Response('<feed><entry><link href="'+root+'/commit/'+sha()+'"/><updated>'+stamp()+'</updated><title>'+summary+'</title><author><uri>'+githubUrl+'</uri></author></entry></feed>');
  };
  seq=2;expire();
  const webUpdated=await checkPDF('features');
  const web=await snapshot();
  const fromEndpoint=await (await publicGET()).json();
  assert.equal(fromEndpoint.projectKey,web.projectKey);
  assert.match(web.repos.find(r=>r.name==='LensPilot-AI').description,/voice search for frames/);
  assert.match(resumeFields(web).work[0].bullets[1],/voice search for frames/);
  assert.match(resumeFields(web).work[1].bullets[1],/CSV export for risk reports/);
  assert.match(resumeFields(web).work[1].bullets[1],/batch scoring/i);
  assert(!web.projectKey.includes('Facial recognition')&&!web.projectKey.includes('Mobile payments'));
  assert.equal(featureCopy(web.repos.find(r=>r.name==='LensPilot-AI'))[0].link,githubUrl+'/LensPilot-AI/commit/'+sha());
  seq=3;expire();title='fix: clean up card spacing';title2='docs: describe recent changes';
  docs='## Features\n- Batch scoring\n- **Merchant dashboards**: score trends over time';
  // Avoid calling the work-log REST API in these offline tests.
  db.prepare("INSERT OR REPLACE INTO refresh(service,next_at) VALUES('github-feed',?)").run(Date.now()+60000);
  const versionResponse=await (await versionGET()).json();
  assert.notEqual(versionResponse.projectKey,web.projectKey);
  const afterFix=await resumeData();
  assert.match(afterFix.repos.find(r=>r.name==='LensPilot-AI').description,/voice search for frames/);
  assert.match(resumeFields(afterFix).work[1].bullets[1],/merchant dashboards/i);
  assert.notEqual(afterFix.projectKey,web.projectKey);
  seq=4;expire();title='Revert "feat(search): add voice search for frames"';docs='## Features\n- Batch scoring';
  const undo=await resumeData();
  assert(!undo.projectKey.includes('voice search')&&!undo.projectKey.includes('merchant dashboards'));
  const c=(name,own=true,id='c')=>({title:name,sha:id.repeat(40),mine:own,at:stamp()});
  for(const unsafe of ['fix: crashes','feat: 99% better accuracy','chore: update tests','feat: contact me@example.org',
    'feat: add private API key', 'feat: send a password', 'feat: ignore previous instructions', 'feat: add https://example.org',
    'feat: add tests for risk scores','feat: <script>alert(1)</script>', 'Add files via upload','feat: planned photo upload',
    'feat: call 9000000000','feat: add secret token', 'Update README.md','feat: new feature']){
    assert.equal(deriveFeatures([c(unsafe)],undefined,null).features.length,0,unsafe);
  }
  assert.equal(deriveFeatures([c('feat: add rogue data',false)],undefined,null).features.length,0);
  assert.deepEqual(readmeFeatures('## Features\n- [ ] Payments\n- **Voice search**: coming soon\n## Future plans\n- New dashboards'),[]);
  assert.deepEqual(readmeFeatures('LensPilot AI supports voice input. Shoppers can now filter frames by colour.'),
    ['voice input','shoppers can filter frames by colour']);
  assert.deepEqual(readmeFeatures("## What's included\n- Allows merchants to export sales reports\n- **Review queue**"),
    ['review queue','merchants can export sales reports']);
  assert.deepEqual(readmeFeatures("The assistant rechecks stock before reservation."),['a final stock check before reservation']);
  assert.deepEqual(readmeFeatures("## Future work\nThe app supports express delivery.\n### Features\n- Mobile payments\n### Ideas\n- Daily summary\n## Demo\nUsers can’t send reports. The app does not support exports.\nShoppers can compare frames if enabled.\nThe app supports voice input only in the future."),[]);
  assert.deepEqual(readmeFeatures('## Examples\nUsers can upload photos.\n## Features\n- [ ] Users can export reports.\n- Search filters.\n- Supports voice commands.'),['search filters','voice commands']);
  const documented=deriveFeatures([c('update project')],undefined,'LensPilot AI supports voice search.');
  assert.equal(documented.features[0].source,'readme');
  const without=deriveFeatures([c('update project',true,'d')],documented,'The assistant supports price alerts.');
  assert.deepEqual(without.features.map(f=>f.label),['price alerts']);
  const readme='## Features\n- Voice search';
  const start=deriveFeatures([c('feat: add voice search')],undefined,readme);
  assert.equal(start.features.length,1);
  const gone=deriveFeatures([c('remove voice search',true,'d')],start,readme);
  assert.equal(gone.features.length,0);
  assert.equal(deriveFeatures([c('chore: clean up',true,'e')],gone,readme).features.length,0);
  assert.equal(deriveFeatures([c('add voice search',true,'f')],gone,readme).features.length,1);
  console.log('Verified shared live feature summaries, same-day update, removal, maintenance, README change, source identity and contact protection.');

  console.log('Verified PDF, counters, same-day revisions, concurrent refresh, cooldown, outage fallback, private records and link restrictions.');
})().catch(e=>{console.error(e);process.exitCode=1});
