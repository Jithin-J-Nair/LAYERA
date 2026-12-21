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
   failures.push({title:[...(suite.title?[suite.title]:[]),spec.title].filter(Boolean).join(' › '),message:error.message??result.status,stack:error.stack??'',attachments:result.attachments??[]});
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
  lines.push(`### ${f.title}`, '', '```text', f.message, f.stack, '```', '', ...f.attachments.map(a=>`Attachment: ${a.name} (${a.path??a.body??'in artifact'})`), '');
 }
}
for(const name of logs){
 const logPath=path.resolve('test-results',name);
 if(fs.existsSync(logPath)){const tail=fs.readFileSync(logPath,'utf8').split(/\r?\n/).slice(-50).join('\n');lines.push(`### ${name}`, '', '```text', tail, '```', '');console.error(`::error title=${name}::${tail.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);}
}
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n'));
