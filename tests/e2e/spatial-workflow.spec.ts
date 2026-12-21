import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const adminEmail = process.env.ADMIN_EMAIL ?? 'e2e-admin@layera.invalid';
const adminPassword = 'E2E-Password-2026!Stable';
const browserDiagnostics: { checkpoint: string; at: string; detail?: string }[] = [];
const browserNetwork: { event: string; at: string; method: string; url: string; status?: number; elapsedMs?: number }[] = [];
const requestStartedAt = new WeakMap<object, number>();
const diagnosticPages: Page[] = [];
const diagnosticsFile = path.join(process.cwd(), 'test-results', 'e2e-diagnostics.json');
const persistDiagnostics = () => {
  try {
    fs.mkdirSync(path.dirname(diagnosticsFile), { recursive: true });
    fs.writeFileSync(diagnosticsFile, JSON.stringify({
      checkpoints: browserDiagnostics,
      network: browserNetwork.slice(-100),
    }, null, 2));
  } catch (error) {
    console.error(`[E2E diagnostics unavailable] ${redact(String(error))}`);
  }
};

const redact = (value: string) => value
  .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [REDACTED]')
  .replace(/(password|passwd|token|authorization|cookie|secret|api[_-]?key)(\s*[=:]\s*)[^\s&,;]+/gi, '$1$2[REDACTED]')
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
  .slice(0, 2_000);
const safeUrl = (raw: string) => {
  try { const url = new URL(raw); return `${url.origin}${url.pathname}`; }
  catch { return '[unavailable URL]'; }
};

// Preserve the last known phase and browser failures even when the enclosing test times out.
test.afterEach(async ({ page }, testInfo) => {
  try {
    const pages = [...new Set([page, ...diagnosticPages])];
    const snapshots = await Promise.all(pages.map(async (candidate) => {
      if (candidate.isClosed()) return { url: '(closed)' };
      try {
        return {
          url: safeUrl(candidate.url()),
          title: redact(await candidate.title()),
          bodyText: redact(await candidate.locator('body').innerText({ timeout: 2_000 })),
        };
      } catch (error) {
        return { url: safeUrl(candidate.url()), snapshotError: redact(String(error)) };
      }
    }));
    const diagnosticPayload = JSON.stringify({
      checkpoints: browserDiagnostics.map((entry) => ({ ...entry, detail: entry.detail ? redact(entry.detail) : undefined })),
      network: browserNetwork.slice(-100),
      pages: snapshots,
      errors: testInfo.errors.map((error) => redact(error.message)),
    }, null, 2);
    fs.writeFileSync(diagnosticsFile, diagnosticPayload);
    await testInfo.attach('browser-diagnostics.json', {
      path: diagnosticsFile,
      contentType: 'application/json',
    });
  } catch (error) {
    // Diagnostics must never replace the original assertion, navigation, crash, or timeout failure.
    console.error(`[E2E diagnostics unavailable] ${redact(String(error))}`);
  } finally {
    diagnosticPages.length = 0;
    browserDiagnostics.length = 0;
    browserNetwork.length = 0;
  }
});

test('browser workflow: demo facility upload, recovery, edit, 3D, approval, public render, second revision and rollback', async ({ page, browser }) => {
  test.setTimeout(180_000);
  const consoleErrors: string[] = [];
  const networkFailures: string[] = [];
  try { fs.rmSync(diagnosticsFile, { force: true }); } catch { /* the report hook will surface any subsequent write failure */ }
  const checkpoint = (name: string, detail?: string) => {
    browserDiagnostics.push({ checkpoint: name, at: new Date().toISOString(), detail: detail ? redact(detail) : undefined });
    persistDiagnostics();
    console.log(`[E2E checkpoint] ${name}${detail ? `: ${redact(detail)}` : ''}`);
  };
  const watchPage = (candidate: Page) => {
    diagnosticPages.push(candidate);
    candidate.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(redact(message.text()));
    });
    candidate.on('pageerror', (error) => consoleErrors.push(redact(error.message)));
    candidate.on('crash', () => consoleErrors.push('Browser page crashed'));
    candidate.on('request', (request) => {
      requestStartedAt.set(request, Date.now());
      browserNetwork.push({ event: 'request', at: new Date().toISOString(), method: request.method(), url: safeUrl(request.url()) });
      persistDiagnostics();
    });
    candidate.on('response', (response) => {
      const request = response.request();
      const started = requestStartedAt.get(request);
      browserNetwork.push({ event: 'response', at: new Date().toISOString(), method: request.method(), url: safeUrl(response.url()), status: response.status(), elapsedMs: started ? Date.now() - started : undefined });
      persistDiagnostics();
    });
    candidate.on('requestfailed', (request) => {
      const failed = redact(`${request.method()} ${safeUrl(request.url())} failed: ${request.failure()?.errorText ?? 'unknown failure'}`);
      networkFailures.push(failed);
      browserNetwork.push({ event: `failed: ${failed}`, at: new Date().toISOString(), method: request.method(), url: safeUrl(request.url()) });
      persistDiagnostics();
    });
    candidate.on('response', (response) => {
      if (response.status() >= 400) networkFailures.push(redact(`${response.status()} ${response.request().method()} ${safeUrl(response.url())}`));
    });
  };
  watchPage(page);

  await test.step('verify empty public state and authenticate to Studio', async () => {
    const initialFacilities = await page.request.get('http://127.0.0.1:3000/api/v1/facilities');
    expect(initialFacilities.ok()).toBeTruthy();
    expect((await initialFacilities.json()).data).toEqual([]);
    const missingLegacyScene = await page.request.get('http://127.0.0.1:3000/api/v1/scene/tokyo-station/manifest');
    expect(missingLegacyScene.status()).toBe(404);

    await page.goto('/');
    await page.getByLabel('Email').fill(adminEmail);
    await page.getByLabel('Password').fill(adminPassword);
    await page.getByRole('button', { name: /sign in securely/i }).click();
    try {
      await expect(page.locator('.studio')).toBeVisible({ timeout: 15_000 });
    } catch {
      const loginAlert = await page.locator('.login-card .alert').allTextContents();
      throw new Error(redact(`Studio login did not complete; alert=${loginAlert.join(' | ') || '(none)'}; url=${safeUrl(page.url())}; consoleErrors=${consoleErrors.join(' || ') || '(none)'}; network=${networkFailures.slice(-20).join(' || ') || '(none)'}`));
    }
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    checkpoint('Studio authenticated');
  });

  let levelId = '';
  let facilityId = '';
  await test.step('create a deterministic synthetic facility and choose its floor', async () => {
    await page.getByRole('button', { name: 'Create LAYERA DEMO FACILITY' }).click();
    checkpoint('create facility action returned');
    await expect(page.getByText('Synthetic LAYERA DEMO FACILITY created. No real-world dimensions or place claims.')).toBeVisible();
    checkpoint('facility creation notice rendered');
    const facilitySelect = page.getByLabel('Active facility');
    facilityId = await facilitySelect.inputValue();
    await expect(facilitySelect.locator('option:checked')).toHaveText('LAYERA DEMO FACILITY');
    checkpoint('created facility is active', `facility=${facilityId}`);
    // Creation already selects the new facility. Re-selecting it fires switchFacility, whose
    // asynchronous completion returns Studio to Overview and unmounts the floor selector.
    const firstFloor = await page.getByLabel('Floor', { exact: true }).locator('option').filter({ hasText: 'DEMO FLOOR 1' }).getAttribute('value');
    if (!firstFloor) throw new Error('Synthetic D1 floor was not listed in Studio');
    checkpoint('demo floor option found', `level=${firstFloor}`);
    await page.getByLabel('Floor', { exact: true }).selectOption(firstFloor);
    levelId = firstFloor;
    checkpoint('demo floor selected', `facility=${facilityId}; level=${levelId}`);
  });

  await test.step('upload, validate, and stage the source floorplan', async () => {
    const featureCollection = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'demo-floor.geojson'), 'utf8'));
    featureCollection.features[0].properties.levelId = levelId;
    await page.getByLabel('Floor-plan file').setInputFiles({
      name: 'demo-floor.geojson',
      mimeType: 'application/geo+json',
      buffer: Buffer.from(JSON.stringify(featureCollection)),
    });
    await page.getByRole('button', { name: 'Upload & inspect' }).click();
    await expect(page.getByText(/demo-floor.geojson loaded as GEOJSON/)).toBeVisible();
    checkpoint('floor plan imported');
  });

  await test.step('edit and save a source-linked draft', async () => {
    await expect(page.getByRole('button', { name: /DEMO COFFEE/ })).toBeVisible();
    await page.getByLabel('Name').fill('DEMO COFFEE ORIGINAL');
    // Move a real polygon control point using the SVG editor, then persist it.
    await page.getByRole('button', { name: 'Move selected vertex' }).click();
    const svg = page.getByRole('img', { name: 'Interactive floor-plan geometry editor' });
    await svg.locator('circle').first().click();
    const box = await svg.boundingBox();
    if (!box) throw new Error('2D editor canvas was not laid out');
    await svg.click({ position: { x: box.width * 0.2, y: box.height * 0.2 } });
    await page.getByLabel('Mark this geometry explicitly as DEMONSTRATION DATA').check();
    await page.getByRole('button', { name: 'Save selected draft' }).click();
    await expect(page.getByText(/Saved source-linked draft revision 1/)).toBeVisible();
    checkpoint('draft saved');
  });

  await test.step('reload and recover the persisted source-linked draft', async () => {
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await page.getByRole('button', { name: 'Import sources' }).click();
    await expect(page.getByRole('button', { name: /demo-floor.geojson/ })).toBeVisible();
    await page.getByRole('button', { name: /demo-floor.geojson/ }).click();
    await expect(page.getByLabel('Name')).toHaveValue('DEMO COFFEE ORIGINAL');
    checkpoint('persisted draft recovered');
  });

  await test.step('exercise the 3D preview', async () => {
    await page.getByRole('button', { name: 'Open 3D preview' }).click();
    await expect(page.getByText('Interactive 3D draft preview')).toBeVisible();
    const previewCanvas = page.locator('canvas').last();
    await expect(previewCanvas).toBeVisible();
    await previewCanvas.click({ position: { x: 400, y: 180 } });
    await page.getByRole('button', { name: 'Return to editor' }).click();
    checkpoint('3D preview exercised');
  });

  await test.step('review, approve and publish the first version', async () => {
    await page.getByRole('button', { name: 'Submit review' }).click();
    await expect(page.getByText(/IN_REVIEW/)).toBeVisible();
    await page.getByRole('button', { name: /Approve \(admin\)/ }).click();
    await expect(page.getByText(/APPROVED/)).toBeVisible();
    await page.getByRole('button', { name: 'Publish DEMO' }).click();
    await expect(page.getByText(/DEMO publication v1/)).toBeVisible();
    checkpoint('first approval and publication complete');
  });

  const publicPage = await browser.newPage();
  watchPage(publicPage);
  await test.step('verify public rendering, search, and selection', async () => {
    await publicPage.goto('http://127.0.0.1:3000');
    await expect(publicPage.getByRole('heading', { name: 'LAYERA DEMO FACILITY', level: 1 })).toBeVisible();
    checkpoint('public facility rendered');
    const search = publicPage.getByRole('textbox', { name: 'Search places' });
    await search.fill('DEMO COFFEE ORIGINAL');
    await publicPage.getByRole('button', { name: /DEMO COFFEE ORIGINAL/ }).click();
    await expect(publicPage.getByRole('heading', { name: 'DEMO COFFEE ORIGINAL' })).toBeVisible();
    await publicPage.locator('.canvas-holder canvas').click({ position: { x: 400, y: 190 } });
    await expect(publicPage.getByRole('heading', { name: 'DEMO COFFEE ORIGINAL', level: 2 })).toBeVisible();
  });

  await test.step('publish a second immutable revision, then rollback', async () => {
    await page.getByLabel('Name').fill('DEMO COFFEE UPDATED');
    await page.getByRole('button', { name: 'Save selected draft' }).click();
    await expect(page.getByText(/Saved source-linked draft revision 1/)).toBeVisible();
    await page.getByRole('button', { name: 'Submit review' }).click();
    await page.getByRole('button', { name: /Approve \(admin\)/ }).click();
    await page.getByRole('button', { name: 'Publish DEMO' }).click();
    await expect(page.getByText(/DEMO publication v2/)).toBeVisible();
    await publicPage.reload();
    await expect(publicPage.getByRole('heading', { name: 'LAYERA DEMO FACILITY', level: 1 })).toBeVisible();
    await publicPage.getByRole('textbox', { name: 'Search places' }).fill('DEMO COFFEE UPDATED');
    await publicPage.getByRole('button', { name: /DEMO COFFEE UPDATED/ }).click();
    await expect(publicPage.getByRole('heading', { name: 'DEMO COFFEE UPDATED', level: 2 })).toBeVisible();
    await page.getByRole('button', { name: 'Rollback latest publication' }).click();
    await expect(page.getByText(/Restored previous snapshot as publication version 3/)).toBeVisible();
    await publicPage.reload();
    await expect(publicPage.getByRole('heading', { name: 'LAYERA DEMO FACILITY', level: 1 })).toBeVisible();
    await publicPage.getByRole('textbox', { name: 'Search places' }).fill('DEMO COFFEE ORIGINAL');
    await publicPage.getByRole('button', { name: /DEMO COFFEE ORIGINAL/ }).click();
    await expect(publicPage.getByRole('heading', { name: 'DEMO COFFEE ORIGINAL', level: 2 })).toBeVisible();
    await expect(publicPage.getByRole('button', { name: /DEMO COFFEE UPDATED/ })).toHaveCount(0);
    checkpoint('rollback verified on public page');

    const privateDraft = await publicPage.request.get(`/api/v1/admin/facilities/${facilityId}/spatial-drafts`);
    expect(privateDraft.status()).toBe(401);
    expect(consoleErrors).toEqual([]);
  });
});
