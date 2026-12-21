const fs=require('node:fs');
const path=require('node:path');
const resultsPath=path.resolve('test-results/results.json');
if(!fs.existsSync(resultsPath)){console.error('Playwright JSON report missing; inspect the test step output and trace artifacts.');process.exit(0)}
const report=JSON.parse(fs.readFileSync(resultsPath,'utf8'));
const failures=[];
function visit(suite){for(const spec of suite.specs??[])for(const test of spec.tests??[])for(const result of test.results??[])if(result.status==='failed'||result.status==='timedOut'){const error=result.error??{};failures.push({title:[...(suite.title?[suite.title]:[]),spec.title].filter(Boolean).join(' › '),message:error.message??result.status,stack:error.stack??'',attachments:result.attachments??[]})}for(const child of suite.suites??[])visit(child)}
for(const suite of report.suites??[])visit(suite);
const lines=['## Playwright failure diagnostics',''];
if(!failures.length)lines.push('The test command failed but the JSON reporter found no failed test entry. Check startup/runner output.');
for(const f of failures){const detail=`${f.title}: ${f.message}`.replace(/\r?\n/g,' ');console.error(`::error title=Playwright E2E::${detail.replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A')}`);lines.push(`### ${f.title}`, '', '```text', f.message, f.stack, '```', '', ...f.attachments.map(a=>`Attachment: ${a.name} (${a.path??a.body??'available in Playwright artifact'})`), '')}
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n'));
