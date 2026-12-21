import {test,expect} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';
const adminEmail=process.env.ADMIN_EMAIL??'e2e-admin@layera.invalid';const adminPassword='E2E-Password-2026!Stable';

test('browser workflow: demo facility upload, recovery, edit, 3D, approval, public render, second revision and rollback',async({page,browser})=>{
 const consoleErrors:string[]=[];page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});page.on('pageerror',e=>consoleErrors.push(e.message));page.on('requestfailed',r=>consoleErrors.push(`${r.method()} ${r.url()} failed: ${r.failure()?.errorText}`));
 const initialFacilities=await page.request.get('http://127.0.0.1:3000/api/v1/facilities');expect(initialFacilities.ok()).toBeTruthy();expect((await initialFacilities.json()).data).toEqual([]);
 const missingLegacyScene=await page.request.get('http://127.0.0.1:3000/api/v1/scene/tokyo-station/manifest');expect(missingLegacyScene.status()).toBe(404);
 await page.goto('/');await page.getByLabel('Email').fill(adminEmail);await page.getByLabel('Password').fill(adminPassword);await page.getByRole('button',{name:/sign in securely/i}).click();
 try{await expect(page.locator('.studio')).toBeVisible({timeout:15_000})}catch{const loginAlert=await page.locator('.login-card .alert').allTextContents();throw new Error(`Studio login did not complete; alert=${loginAlert.join(' | ')||'(none)'}; url=${page.url()}; consoleErrors=${consoleErrors.join(' || ')||'(none)'}`)}
 await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible();await page.getByRole('button',{name:'Create LAYERA DEMO FACILITY'}).click();
 await expect(page.getByText('Synthetic LAYERA DEMO FACILITY created. No real-world dimensions or place claims.')).toBeVisible();
 const facilitySelect=page.getByLabel('Active facility');await facilitySelect.selectOption({label:'LAYERA DEMO FACILITY'});
 await page.getByLabel('Floor').selectOption({label:/D1/});const levelId=await page.getByLabel('Floor').inputValue();
 const featureCollection=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','demo-floor.geojson'),'utf8'));featureCollection.features[0].properties.levelId=levelId;
 await page.getByLabel('Floor-plan file').setInputFiles({name:'demo-floor.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(featureCollection))});await page.getByRole('button',{name:'Upload & inspect'}).click();await expect(page.getByText(/demo-floor.geojson loaded as GEOJSON/)).toBeVisible();
 await expect(page.getByRole('button',{name:/DEMO COFFEE/})).toBeVisible();await page.getByLabel('Name').fill('DEMO COFFEE ORIGINAL');
 // Move a real polygon control point using the SVG editor, then persist it.
 await page.getByRole('button',{name:'Move selected vertex'}).click();const svg=page.getByRole('img',{name:'Interactive floor-plan geometry editor'});await svg.locator('circle').first().click();const box=await svg.boundingBox();if(!box)throw new Error('2D editor canvas was not laid out');await svg.click({position:{x:box.width*.2,y:box.height*.2}});
 await page.getByLabel('Mark this geometry explicitly as DEMONSTRATION DATA').check();await page.getByRole('button',{name:'Save selected draft'}).click();await expect(page.getByText(/Saved source-linked draft revision 1/)).toBeVisible();
 // Reload the browser and recover the source-linked corrected geometry from the saved import list.
 await page.reload();await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible();await page.getByRole('button',{name:'Import sources'}).click();await expect(page.getByRole('button',{name:/demo-floor.geojson/})).toBeVisible();await page.getByRole('button',{name:/demo-floor.geojson/}).click();await expect(page.getByLabel('Name')).toHaveValue('DEMO COFFEE ORIGINAL');
 await page.getByRole('button',{name:'Open 3D preview'}).click();await expect(page.getByText('Interactive 3D draft preview')).toBeVisible();await expect(page.locator('canvas').last()).toBeVisible();await page.locator('canvas').last().click({position:{x:400,y:180}});await page.getByRole('button',{name:'Return to editor'}).click();
 await page.getByRole('button',{name:'Submit review'}).click();await expect(page.getByText(/IN_REVIEW/)).toBeVisible();await page.getByRole('button',{name:'Approve \(admin\)'}).click();await expect(page.getByText(/APPROVED/)).toBeVisible();await page.getByRole('button',{name:'Publish DEMO'}).click();await expect(page.getByText(/DEMO publication v1/)).toBeVisible();
 const publicPage=await browser.newPage();publicPage.on('pageerror',e=>consoleErrors.push(e.message));publicPage.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});await publicPage.goto('http://127.0.0.1:3000');await expect(publicPage.getByRole('heading',{name:'LAYERA DEMO FACILITY'})).toBeVisible();
 const search=publicPage.getByRole('textbox',{name:'Search places'});await search.fill('DEMO COFFEE ORIGINAL');await publicPage.getByRole('button',{name:/DEMO COFFEE ORIGINAL/}).click();await expect(publicPage.getByRole('heading',{name:'DEMO COFFEE ORIGINAL'})).toBeVisible();await publicPage.locator('.canvas-holder canvas').click({position:{x:400,y:190}});await expect(publicPage.getByText('DEMO COFFEE ORIGINAL')).toBeVisible();
 // The same entity receives a new immutable draft identity after publication.
 await page.getByLabel('Name').fill('DEMO COFFEE UPDATED');await page.getByRole('button',{name:'Save selected draft'}).click();await expect(page.getByText(/Saved source-linked draft revision 1/)).toBeVisible();await page.getByRole('button',{name:'Submit review'}).click();await page.getByRole('button',{name:'Approve \(admin\)'}).click();await page.getByRole('button',{name:'Publish DEMO'}).click();await expect(page.getByText(/DEMO publication v2/)).toBeVisible();
 await expect(publicPage.getByText('DEMO COFFEE UPDATED')).toBeVisible({timeout:20_000});
 await page.getByRole('button',{name:'Rollback latest publication'}).click();await expect(page.getByText(/Restored previous snapshot as publication version 3/)).toBeVisible();
 await expect(publicPage.getByText('DEMO COFFEE ORIGINAL')).toBeVisible({timeout:20_000});await expect(publicPage.getByText('DEMO COFFEE UPDATED')).toHaveCount(0);
 const privateDraft=await publicPage.request.get('/api/v1/admin/facilities/'+(await facilitySelect.inputValue())+'/spatial-drafts');expect(privateDraft.status()).toBe(401);expect(consoleErrors).toEqual([]);await publicPage.close();
});
