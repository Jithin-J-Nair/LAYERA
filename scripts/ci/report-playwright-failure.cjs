const fs=require('node:fs');
const path=require('node:path');
const resultsPath=path.resolve('test-results/results.json');
const logs=['api-server.log','public-web-server.log','studio-server.log'];
const lines=['## Playwright failure diagnostics',''];
if(!fs.existsSync(resultsPath)){
 const text='Playwright JSON report missing; test may have failed while starting API/Studio/web or before reporter finalization.';
 console.error(`::error title=Playwright E2E diagnostics::${text}`);
 lines.push(text);
}else{
 const report=JSON.parse(fs.readFileSync(resultsPath,'utf8'));
 const failures=[];
 function visit(suite){
  for(const spec of suite.specs??[])for(const test of spec.tests??[])for(const result of test.results??[])if(result.status==='failed'||result.status==='timedOut'){
   const error=result.error??{};
   failures.push({title:[...(suite.title?[suite.title]:[]),spec.title].filter(Boolean).join(' › '),message:error.message??result.status,stack:error.stack??'',attachments:result.attachments??[],steps:result.steps??[]});
  }
  for(const child of suite.suites??[])visit(child);
 }
 for(const suite of report.suites??[])visit(suite);
 if(!failures.length){
  const diagnostic=JSON.stringify({status:report.status,stats:report.stats,errors:report.errors??[],suiteTitles:(report.suites??[]).map(s=>s.title)});
  console.error(`::error title=Playwright E2E diagnostics::No failed spec decoded; ${diagnostic.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);
  lines.push('No failed spec decoded from JSON report.', '', '```json', diagnostic, '```', '');
 }
 for(const f of failures){
  const detail=`${f.title}: ${f.message}`.replace(/\r?\n/g,' ');
  console.error(`::error title=Playwright E2E::${detail.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);
  const flattened=[];
  const visitSteps=(steps)=>{for(const step of steps??[]){flattened.push({title:step.title,duration:step.duration,status:step.error?'failed':'completed'});visitSteps(step.steps)}};
  visitSteps(f.steps);
  const tailSteps=flattened.slice(-12);
  if(tailSteps.length){
   const stepSummary=tailSteps.map(s=>`${s.status}: ${s.title} (${Math.round(s.duration??0)}ms)`).join(' | ');
   console.error(`::error title=Playwright last steps::${stepSummary.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);
   lines.push('Last recorded browser steps:', '', '```text', ...tailSteps.map(s=>`${s.status}: ${s.title} (${Math.round(s.duration??0)}ms)`), '```', '');
  }
  let emittedDiagnostics=false;
  const diagnosticPaths=f.attachments.filter(a=>a.name==='browser-diagnostics.json'&&a.path).map(a=>path.resolve(a.path));
  diagnosticPaths.push(path.resolve('test-results/e2e-diagnostics.json'));
  for(const resolved of [...new Set(diagnosticPaths)]){
   if(!resolved.startsWith(path.resolve('test-results')+path.sep)||!fs.existsSync(resolved))continue;
   try{
    const diagnostic=JSON.parse(fs.readFileSync(resolved,'utf8'));
    if(emittedDiagnostics)continue;
    emittedDiagnostics=true;
    const checkpoints=(diagnostic.checkpoints??[]).map(x=>x.checkpoint).filter(Boolean).slice(-20);
    const urls=(diagnostic.pages??[]).map(x=>x.url).filter(Boolean);
    const network=(diagnostic.network??[]).slice(-30).map(x=>`${x.event} ${x.method} ${x.url}${x.status?` ${x.status}`:''}${x.elapsedMs!==undefined?` ${x.elapsedMs}ms`:''}`);
    const summary=`checkpoints=${checkpoints.join(' > ')||'(none)'}; pages=${urls.join(' | ')||'(none)'}; network=${network.join(' | ')||'(none)'}`;
    console.error(`::error title=Playwright browser diagnostics::${summary.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);
    lines.push('Browser checkpoint summary:', '', '```text', summary, '```', '');
   }catch(error){lines.push(`Could not parse browser diagnostics attachment: ${error.message}`,'');}
  }
  lines.push(`### ${f.title}`, '', '```text', f.message, f.stack, '```', '', ...f.attachments.map(a=>`Attachment: ${a.name} (${a.path??a.body??'in artifact'})`), '');
 }
}
for(const name of logs){
 const logPath=path.resolve('test-results',name);
 if(fs.existsSync(logPath)){const tail=fs.readFileSync(logPath,'utf8').split(/\r?\n/).slice(-50).join('\n');lines.push(`### ${name}`, '', '```text', tail, '```', '');console.error(`::error title=${name}::${tail.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);}
}
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n'));
