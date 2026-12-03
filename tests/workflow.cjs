'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TRUSTORY_URL||'http://127.0.0.1:4193';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 const results=[],out=path.join(__dirname,'../qa/workflow');await fs.mkdir(out,{recursive:true});
 const check=(name,ok)=>{results.push({name,passed:!!ok});console.log(`${ok?'PASS':'FAIL'} ${name}`);};
 try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const nav=async view=>page.locator(`.product-nav [data-view="${view}"]`).click();
 await page.goto(base,{waitUntil:'networkidle'});
 check('ten hierarchical navigation entries',await page.locator('.product-nav [data-view]').count()===10);
 check('no legacy panels visible',await page.locator('.tab-panel').evaluateAll(p=>p.every(x=>x.hidden)));
 await page.screenshot({path:path.join(out,'after-home.png'),fullPage:true});
 await page.getByRole('button',{name:'Create case',exact:true}).click();await page.locator('#newCaseTitle').fill('Workflow end-to-end');await page.locator('#createCaseForm button[type="submit"]').click();
 await page.waitForFunction(()=>document.querySelector('#moduleView h2')?.textContent==='Case Overview');
 const caseId=await page.locator('#contextCasePicker').inputValue();
 check('A: new case has zero invented sources or findings',await page.evaluate(()=>{const s=TruStory.state(),c=s.cases.find(c=>c.id===s.activeId);return c.statements.length===0&&TruStory.compareCase(c).length===0}));
 await nav('evidence');
 await page.locator('#evidenceInput').setInputFiles([{name:'a.txt',mimeType:'text/plain',buffer:Buffer.from('The gate was open when the truck arrived.')},{name:'b.txt',mimeType:'text/plain',buffer:Buffer.from('The gate was closed when the truck arrived.')}]);
 await page.waitForFunction(()=>document.querySelector('#evidenceTable')?.textContent.includes('b.txt'));
 check('A: files registered inside active investigation',await page.locator('#evidenceTable tbody tr').count()===2);
 await page.getByRole('button',{name:'Process pending evidence',exact:true}).click();
 await page.waitForFunction(()=>TruStory.state().localEvidence.filter(e=>e.caseId===TruStory.state().activeId).every(e=>e.status==='Processed'),null,{timeout:30000});
 check('A: processing creates two statements without changing case',(await page.locator('#contextCasePicker').inputValue())===caseId&&await page.evaluate(()=>TruStory.getCurrentCase().statements.length)===2);
 await nav('interviews');check('A: extracted text is inspectable',(await page.locator('#iwTranscript').innerText()).includes('gate was open'));
 await nav('analysis');await page.getByRole('button',{name:'Compare statements with Bedrock',exact:true}).first().click();
 await page.waitForFunction(()=>document.querySelector('#moduleView h2')?.textContent==='Review Findings'&&document.querySelector('.p-lab-main'),null,{timeout:60000});
 check('A: real Bedrock finds discrepancy from raw text',await page.locator('.p-lab-item').count()>=1);
 await page.locator('.p-decision').filter({hasText:'Needs context'}).click();await page.locator('#labRationale').fill('Verify the original gate record.');await page.locator('#labRationale').blur();
 await page.screenshot({path:path.join(out,'after-review.png'),fullPage:true});
 await nav('reports');check('A: report reflects decision rationale and draft readiness',/Verify the original gate record/.test(await page.locator('#reportDoc').innerText())&&/need additional context/.test(await page.locator('#moduleView').innerText()));
 const dw=page.waitForEvent('download');await page.getByRole('button',{name:'Download JSON',exact:true}).click();const downloaded=await dw;const bundle=JSON.parse(await fs.readFile(await downloaded.path(),'utf8'));check('A: exports include case review and registered evidence',bundle.case.id===caseId&&bundle.registeredEvidence.length===2&&Object.values(bundle.review.decisions).includes('needs-context'));
 await page.screenshot({path:path.join(out,'journey-a-report.png'),fullPage:true});
 // Resume and return to same finding, through modern source inspector only.
 await page.reload({waitUntil:'networkidle'});check('B: case and workspace resume after reload',await page.locator('#contextCasePicker').inputValue()===caseId&&await page.locator('#moduleView h2').first().innerText()==='Reports');
 await page.screenshot({path:path.join(out,'journey-b-resume.png'),fullPage:true});await nav('reviews');const before=await page.locator('.p-lab-head').innerText();await page.getByRole('button',{name:'Open source',exact:true}).first().click();check('C: source opens in consolidated statements',await page.locator('#moduleView h2').first().innerText()==='Statements & Interviews');
 await page.screenshot({path:path.join(out,'journey-c-source.png'),fullPage:true});await page.getByRole('button',{name:'Return to finding review',exact:true}).click();check('C: same finding and rationale restored',before===await page.locator('.p-lab-head').innerText()&&/original gate/.test(await page.locator('#labRationale').inputValue()));
 await nav('analysis');for(const label of ['Timeline','Relationships','Source Coverage','Statement Comparison']){await page.locator('.analysis-tabs').getByRole('button',{name:label,exact:true}).click();assert.equal(await page.locator('#contextCasePicker').inputValue(),caseId);}check('D: all four analysis perspectives preserve case',true);await page.screenshot({path:path.join(out,'journey-d-analysis.png'),fullPage:true});
 await page.locator('#contextCasePicker').selectOption('riverside-incident');await nav('evidence');check('E: other case has no leaked evidence',!((await page.locator('#evidenceTable').innerText()).includes('a.txt')));
 await nav('reviews');check('E: other case has no leaked rationale',!(await page.locator('#labRationale').inputValue()).includes('original gate'));
 await page.screenshot({path:path.join(out,'journey-e-other-case.png'),fullPage:true});await page.locator('#contextCasePicker').selectOption(caseId);await nav('reviews');check('E: returning restores original review',/original gate/.test(await page.locator('#labRationale').inputValue()));
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload({waitUntil:'networkidle'});await context.setOffline(true);await page.reload({waitUntil:'load'});await nav('reviews');check('G: offline case and review restored',/original gate/.test(await page.locator('#labRationale').inputValue()));await page.locator('.p-decision').filter({hasText:'Difference confirmed'}).click();await nav('reports');check('G: offline report works',/Difference confirmed/.test(await page.locator('#reportDoc').innerText()));await page.screenshot({path:path.join(out,'after-offline-report.png'),fullPage:true});await context.setOffline(false);
 for(const width of [1920,1440,1024,390,320]){await page.setViewportSize({width,height:900});const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);if(!fits)console.log(await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(-12).map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,text:e.textContent.slice(0,45)}))));check(`responsive ${width}: no horizontal overflow`,fits);}
 check('no runtime errors',!errors.length);
 await fs.writeFile(path.join(out,'results.json'),JSON.stringify({checkedAt:new Date().toISOString(),results,errors},null,2));
 assert.equal(results.filter(r=>!r.passed).length,0);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
