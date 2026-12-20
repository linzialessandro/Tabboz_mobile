/**
 * Play-tests for bugs found by driving Tabboz Mobile in a phone viewport.
 *
 *   python3 server.py
 *   node mobile/e2e/bugs.js
 *
 * Touch, 390×844 portrait, 844×390 landscape, and 360×640.
 * Uses Playwright's Chromium when TABBOZ_BROWSER=playwright (CI).
 * Otherwise uses CHROME, or /usr/bin/google-chrome when that file exists.
 * On failure, screenshots and error.txt land in mobile/e2e/artifacts/.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const assert = require('assert');
const { encodeSfida } = require('../js/share-card.js');

const BASE = process.env.TABBOZ_URL || 'http://127.0.0.1:8080/mobile/';
const NOME_KEY = 'HKEY_CURRENT_USER\\Software\\Obscured Truckware\\Tabboz Simulator 32\\Nome';
const ARTIFACTS = path.join(__dirname, 'artifacts');
const openPages = [];

function launchOptions() {
    const options = {
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage']
    };
    if (process.env.TABBOZ_BROWSER === 'playwright') return options;
    if (process.env.CHROME) {
        options.executablePath = process.env.CHROME;
        return options;
    }
    const candidates = [
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium-browser',
        '/usr/bin/chromium'
    ];
    for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
            options.executablePath = candidate;
            return options;
        }
    }
    return options;
}

function clearShots() {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    for (const name of fs.readdirSync(ARTIFACTS)) {
        if (name.endsWith('.png') || name === 'error.txt') {
            fs.unlinkSync(path.join(ARTIFACTS, name));
        }
    }
}

async function capture(err) {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    const lines = [String(err && err.stack || err), ''];
    for (const entry of openPages) {
        lines.push('--- ' + entry.label + ' pageerrors ---');
        lines.push(entry.errors.join('\n') || '(none)');
        lines.push('--- ' + entry.label + ' dialogs ---');
        lines.push(entry.dialogs.join('\n') || '(none)');
        lines.push('--- ' + entry.label + ' console errors ---');
        lines.push(entry.consoleErrors.join('\n') || '(none)');
        if (entry.page.isClosed()) continue;
        const file = path.join(ARTIFACTS, 'failure-' + entry.label + '.png');
        try {
            await entry.page.screenshot({ path: file, fullPage: true });
            lines.push('screenshot: ' + file);
        } catch (shotErr) {
            lines.push('screenshot failed: ' + shotErr.message);
        }
    }
    fs.writeFileSync(path.join(ARTIFACTS, 'error.txt'), lines.join('\n'));
}

async function boot(browser, width, height, url = BASE, labelSuffix = '') {
    const context = await browser.newContext({
        viewport: { width, height },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 1
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    const dialogs = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('dialog', (dialog) => {
        dialogs.push(dialog.type() + ': ' + dialog.message());
        dialog.accept().catch(() => {});
    });
    const label = width + 'x' + height + (labelSuffix ? '-' + labelSuffix : '');
    openPages.push({ page, label, errors, dialogs, consoleErrors });

    const started = Date.now();
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
            lastErr = null;
            break;
        } catch (err) {
            lastErr = err;
            await page.waitForTimeout(400);
        }
    }
    if (lastErr) throw lastErr;

    const start = page.locator('button', { hasText: 'TOCCA PER GIOCARE' });
    await start.waitFor({ state: 'visible', timeout: 45000 });
    await start.tap();
    await page.locator('.dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({
        state: 'visible',
        timeout: 20000
    });
    await page.waitForFunction((key) => !!localStorage.getItem(key), NOME_KEY, { timeout: 20000 });
    await page.waitForFunction(() => !document.querySelector('.window.dlg-14'), undefined, { timeout: 5000 });
    console.log('boot ' + label + ' ' + (Date.now() - started) + 'ms');
    return { context, page, errors, dialogs };
}

async function assertSystemBack(session) {
    const page = session.page;
    const url = page.url();
    const armed = await page.evaluate(() => history.state && history.state.tabboz);
    assert.strictEqual(armed, 1, 'starting the game should arm history');

    await page.locator('.dashboard-nav-grid button', { hasText: 'Negozi' }).tap();
    await page.locator('.window.dlg-8').waitFor({ state: 'visible' });
    const zoccolaro = page.locator('.window.dlg-8 button', { hasText: 'Zoccolaro' });
    await zoccolaro.scrollIntoViewIfNeeded();
    await zoccolaro.tap();
    await page.locator('.window.dlg-81').waitFor({ state: 'visible' });

    await page.goBack({ waitUntil: 'commit' });
    assert.strictEqual(page.url(), url, 'back from Zoccolaro left the app: ' + page.url());
    await page.waitForFunction(() => !document.querySelector('.window.dlg-81'));
    await page.locator('.window.dlg-8').waitFor({ state: 'visible' });

    await page.goBack({ waitUntil: 'commit' });
    assert.strictEqual(page.url(), url, 'back from Negozi left the app: ' + page.url());
    await page.waitForFunction(() => !document.querySelector('.window.dlg-8'));
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });

    await page.goBack({ waitUntil: 'commit' });
    assert.strictEqual(page.url(), url, 'back on the dashboard left the app: ' + page.url());
    const stillHome = await page.evaluate(() => history.state && history.state.tabboz);
    assert.strictEqual(stillHome, 1, 'dashboard back must keep the history trap');
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });

    await page.locator('.dashboard-nav-grid button', { hasText: 'Lavoro' }).tap();
    await page.locator('.window.dlg-13').waitFor({ state: 'visible' });
    const licenziati = page.locator('.window.dlg-13 button', { hasText: 'Licenziati' });
    await licenziati.scrollIntoViewIfNeeded();
    await licenziati.tap();
    await page.locator('#tm-overlays .window.messagebox').waitFor({ state: 'visible' });
    await page.goBack({ waitUntil: 'commit' });
    assert.strictEqual(page.url(), url, 'back from a message box left the app: ' + page.url());
    await page.waitForFunction(() => !document.querySelector('#tm-overlays .window.messagebox'));
    await page.locator('.window.dlg-13').waitFor({ state: 'visible' });
    await page.locator('.dlg-13 .control61536').tap();
    await page.waitForFunction(() => !document.querySelector('.window.dlg-13'));

    await page.locator('#save-manager-open').tap();
    await page.locator('#save-manager-modal').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.getElementById('save-manager-modal'));
    await page.locator('.dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });

    await page.locator('.dashboard-nav-grid button', { hasText: 'Negozi' }).tap();
    await page.locator('.window.dlg-8').waitFor({ state: 'visible' });
    await page.locator('#save-manager-open').tap();
    await page.locator('#save-manager-modal').waitFor({ state: 'visible' });
    await page.goBack({ waitUntil: 'commit' });
    assert.strictEqual(page.url(), url, 'back from save manager left the app: ' + page.url());
    await page.waitForFunction(() => !document.getElementById('save-manager-modal'));
    assert.ok(await page.locator('.window.dlg-8').isVisible(), 'back from save manager must not close Negozi underneath');
    await page.goBack({ waitUntil: 'commit' });
    assert.strictEqual(page.url(), url, 'back from Negozi after save manager left the app: ' + page.url());
    await page.waitForFunction(() => !document.querySelector('.window.dlg-8'));
    await page.locator('.dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });
}

async function assertPinnedActions(session) {
    const page = session.page;

    async function dismissMessageBoxes() {
        for (let k = 0; k < 4; k++) {
            const labeled = page.locator('#tm-overlays .window.messagebox button', { hasText: /^(OK|Sì|Si)$/i }).first();
            const fallback = page.locator('#tm-overlays .window.messagebox button.control1, #tm-overlays .window.messagebox button.control6').first();
            const btn = (await labeled.isVisible().catch(() => false)) ? labeled : fallback;
            if (!(await btn.isVisible().catch(() => false))) break;
            await page.waitForTimeout(450);
            await btn.tap();
            await page.waitForTimeout(150);
        }
        const eventSelector = [100, 101, 102, 103, 104, 105, 106, 107]
            .map((n) => '#screen .window.active-window.dlg-' + n)
            .join(', ');
        for (let k = 0; k < 3; k++) {
            const eventWin = page.locator(eventSelector).first();
            if (!(await eventWin.isVisible().catch(() => false))) break;
            const continua = eventWin.locator('button.control1').first();
            const close = eventWin.locator('.control61536').first();
            const btn = (await continua.isVisible().catch(() => false)) ? continua : close;
            if (!(await btn.isVisible().catch(() => false))) break;
            await page.waitForTimeout(450);
            await btn.tap();
            await page.waitForTimeout(150);
            await page.waitForFunction(
                (sel) => !document.querySelector(sel),
                eventSelector,
                { timeout: 3000 }
            ).catch(() => {});
        }
    }

    async function assertButtonPinned(windowSelector, textMatch, label) {
        const win = page.locator(windowSelector);
        await win.waitFor({ state: 'visible' });
        const btn = win.locator('button', { hasText: textMatch }).first();
        await btn.waitFor({ state: 'visible' });
        const check = await btn.evaluate((el) => {
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            const inViewport = r.width > 0 && r.height > 0
                && r.top >= -1 && r.bottom <= window.innerHeight + 1
                && r.left >= -1 && r.right <= window.innerWidth + 1;
            const hit = inViewport ? document.elementFromPoint(cx, cy) : null;
            return {
                text: (el.innerText || '').replace(/\s+/g, ' ').trim(),
                rect: {
                    top: Math.round(r.top),
                    bottom: Math.round(r.bottom),
                    left: Math.round(r.left),
                    right: Math.round(r.right),
                    width: Math.round(r.width),
                    height: Math.round(r.height)
                },
                viewport: { width: window.innerWidth, height: window.innerHeight },
                inViewport,
                hitOk: Boolean(hit && (hit === el || el.contains(hit)))
            };
        });
        assert.ok(
            check.inViewport && check.hitOk,
            label + ' must be inside viewport and hittable: ' + JSON.stringify(check)
        );
    }

    async function closeToDashboard(subSelector, parentSelector) {
        await page.locator(subSelector + ' .control61536').tap();
        await page.waitForFunction((sel) => !document.querySelector(sel), subSelector);
        await dismissMessageBoxes();
        if (parentSelector && await page.locator(parentSelector).count()) {
            await page.locator(parentSelector).waitFor({ state: 'visible' });
            await page.locator(parentSelector + ' .control61536').tap();
            await page.waitForFunction((sel) => !document.querySelector(sel), parentSelector);
            await dismissMessageBoxes();
        }
        await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });
    }

    // 1. Negozi -> Zoccolaro -> .window.dlg-81 "Compra"
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Negozi' }).tap();
    await dismissMessageBoxes();
    await page.locator('.window.dlg-8').waitFor({ state: 'visible' });
    await page.locator('.window.dlg-8 button', { hasText: 'Zoccolaro' }).tap();
    await dismissMessageBoxes();
    await assertButtonPinned('.window.dlg-81', 'Compra', 'Zoccolaro Compra');
    await closeToDashboard('.window.dlg-81', '.window.dlg-8');

    // 2. Tipa -> /Cerca nuova/ -> .window.dlg-91 "Ci provo"
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Tipa' }).tap();
    await dismissMessageBoxes();
    await page.locator('.window.dlg-9').waitFor({ state: 'visible' });
    await page.locator('.window.dlg-9 button', { hasText: /Cerca nuova/ }).tap();
    await dismissMessageBoxes();
    await assertButtonPinned('.window.dlg-91', 'Ci provo', 'Cerca Tipa Ci provo');
    await closeToDashboard('.window.dlg-91', '.window.dlg-9');

    // 3. Scooter -> Concessionario -> .window.dlg-70 "Conferma"
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Scooter' }).tap();
    await dismissMessageBoxes();
    await page.locator('.window.dlg-7').waitFor({ state: 'visible' });
    await page.locator('.window.dlg-7 button', { hasText: 'Concessionario' }).tap();
    await dismissMessageBoxes();
    await assertButtonPinned('.window.dlg-70', 'Conferma', 'Concessionario Conferma');
    await closeToDashboard('.window.dlg-70', '.window.dlg-7');
}

async function dismissBlockingUi(page) {
    for (let k = 0; k < 4; k++) {
        const labeled = page.locator('#tm-overlays .window.messagebox button', { hasText: /^(OK|Sì|Si)$/i }).first();
        const fallback = page.locator('#tm-overlays .window.messagebox button.control1, #tm-overlays .window.messagebox button.control6').first();
        const btn = (await labeled.isVisible().catch(() => false)) ? labeled : fallback;
        if (!(await btn.isVisible().catch(() => false))) break;
        await page.waitForTimeout(450);
        await btn.tap();
        await page.waitForTimeout(150);
    }
}

async function assertPalestraFits(page, label) {
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Negozi' }).tap();
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-8').waitFor({ state: 'visible' });
    const palestraBtn = page.locator('.window.dlg-8 button', { hasText: 'Palestra' });
    await palestraBtn.scrollIntoViewIfNeeded();
    await palestraBtn.tap();
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-89').waitFor({ state: 'visible' });
    await page.locator('.window.dlg-89 .mobile-palestra-view').waitFor({ state: 'visible' });
    const overflow = await page.evaluate(() => {
        const win = document.querySelector('.window.dlg-89');
        const body = win && win.querySelector('.window-body');
        const view = win && win.querySelector('.mobile-palestra-view');
        const stats = win && win.querySelector('.palestra-stats-grid');
        const measure = (el) => el ? {
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth
        } : null;
        return {
            win: measure(win),
            body: measure(body),
            view: measure(view),
            stats: measure(stats),
            innerWidth: window.innerWidth
        };
    });
    assert.ok(overflow.win, label + ' Palestra window missing');
    assert.ok(
        overflow.win.scrollWidth <= overflow.win.clientWidth,
        label + ' Palestra dlg-89 must not overflow horizontally: ' + JSON.stringify(overflow)
    );
    assert.ok(
        overflow.body && overflow.body.scrollWidth <= overflow.body.clientWidth,
        label + ' Palestra window-body must not overflow horizontally: ' + JSON.stringify(overflow)
    );
    assert.ok(
        overflow.view && overflow.view.scrollWidth <= overflow.view.clientWidth,
        label + ' Palestra view must not overflow horizontally: ' + JSON.stringify(overflow)
    );
    assert.ok(
        overflow.stats && overflow.stats.scrollWidth <= overflow.stats.clientWidth,
        label + ' Palestra stats grid must not overflow horizontally: ' + JSON.stringify(overflow)
    );
    await page.locator('.window.dlg-89 button.control1').tap();
    await page.waitForFunction(() => !document.querySelector('.window.dlg-89'));
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-8 .control61536').tap();
    await page.waitForFunction(() => !document.querySelector('.window.dlg-8'));
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });
}

async function assertJobOfferButtonsFit(page, label) {
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Lavoro' }).tap();
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-13').waitFor({ state: 'visible' });

    let foundLongLabel = false;
    for (let attempt = 0; attempt < 24; attempt++) {
        const cerca = page.locator('.window.dlg-13 button', { hasText: /Cerca lavoro/ });
        await cerca.scrollIntoViewIfNeeded();
        await cerca.tap();
        await dismissBlockingUi(page);
        const offer = page.locator('#screen .window.active-window[class*="dlg-39"]');
        await offer.waitFor({ state: 'visible' });
        const clip = await offer.evaluate((win) => {
            const buttons = [...win.querySelectorAll('.mobile-bottom-bar button')];
            return buttons.map((btn) => {
                const style = getComputedStyle(btn);
                return {
                    text: (btn.innerText || '').replace(/\s+/g, ' ').trim(),
                    clientHeight: btn.clientHeight,
                    scrollHeight: btn.scrollHeight,
                    height: style.height,
                    overflow: btn.scrollHeight > btn.clientHeight + 1
                };
            });
        });
        assert.ok(clip.length >= 2, label + ' job offer must show bottom-bar buttons: ' + JSON.stringify(clip));
        assert.ok(
            clip.every((btn) => !btn.overflow),
            label + ' job offer bottom-bar labels must not clip: ' + JSON.stringify(clip)
        );
        if (clip.some((btn) => /Piccola presenza/i.test(btn.text))) foundLongLabel = true;
        await offer.locator('button.control2').tap();
        await page.waitForFunction(() => !document.querySelector('#screen .window.active-window[class*="dlg-39"]'));
        await dismissBlockingUi(page);
        await page.locator('.window.dlg-13').waitFor({ state: 'visible' });
        if (foundLongLabel) break;
    }
    assert.ok(foundLongLabel, label + ' must open the Piccola presenza job offer at least once');

    await page.locator('.window.dlg-13 .control61536').tap();
    await page.waitForFunction(() => !document.querySelector('.window.dlg-13'));
    await dismissBlockingUi(page);
    await page.locator('.window.dlg-1 .dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({ state: 'visible' });
}

async function assertViralFeatures(page, label) {
    const rankPill = page.locator('.dashboard-rank-pill');
    await rankPill.waitFor({ state: 'visible' });
    const pillText = (await rankPill.innerText()).trim();
    assert.ok(pillText.length > 0, label + ' rank pill must have non-empty text');

    await rankPill.tap();
    await page.locator('#patente-modal').waitFor({ state: 'visible' });
    const canvasDims = await page.locator('#patente-modal canvas.patente-preview-canvas').evaluate((c) => ({
        width: c.width,
        height: c.height
    }));
    assert.strictEqual(canvasDims.width, 900, label + ' patente canvas width must be 900');
    assert.strictEqual(canvasDims.height, 1400, label + ' patente canvas height must be 1400');

    const sfidaBtn = page.locator('#patente-modal .patente-sfida-btn');
    await sfidaBtn.waitFor({ state: 'visible' });
    assert.ok(
        (await sfidaBtn.innerText()).includes('Sfida un amico'),
        label + ' patente modal must show ⚔️ Sfida un amico button'
    );

    if (label === '844x390') {
        const landscapeFit = await page.evaluate(() => {
            const modal = document.getElementById('patente-modal');
            const win = modal && modal.querySelector('.patente-modal-window');
            const actions = modal && modal.querySelector('.patente-actions');
            const canvas = modal && modal.querySelector('.patente-preview-canvas');
            const buttons = actions ? [...actions.querySelectorAll('button')] : [];
            const vh = window.innerHeight;
            const vw = window.innerWidth;
            const winRect = win ? win.getBoundingClientRect() : null;
            const canvasRect = canvas ? canvas.getBoundingClientRect() : null;
            const actionsRect = actions ? actions.getBoundingClientRect() : null;
            return {
                vh,
                vw,
                win: winRect ? {
                    top: Math.round(winRect.top),
                    bottom: Math.round(winRect.bottom),
                    height: Math.round(winRect.height),
                    scrollHeight: win.scrollHeight,
                    clientHeight: win.clientHeight
                } : null,
                canvas: canvasRect ? {
                    left: Math.round(canvasRect.left),
                    right: Math.round(canvasRect.right),
                    top: Math.round(canvasRect.top),
                    bottom: Math.round(canvasRect.bottom)
                } : null,
                actions: actionsRect ? {
                    left: Math.round(actionsRect.left),
                    right: Math.round(actionsRect.right),
                    top: Math.round(actionsRect.top),
                    bottom: Math.round(actionsRect.bottom)
                } : null,
                buttons: buttons.map((btn) => {
                    const r = btn.getBoundingClientRect();
                    return {
                        text: (btn.innerText || '').replace(/\s+/g, ' ').trim(),
                        top: Math.round(r.top),
                        bottom: Math.round(r.bottom),
                        inViewport: r.width > 0 && r.height > 0 && r.top >= -1 && r.bottom <= vh + 1 && r.left >= -1 && r.right <= vw + 1
                    };
                })
            };
        });
        assert.ok(landscapeFit.win, label + ' patente modal window missing: ' + JSON.stringify(landscapeFit));
        assert.ok(
            landscapeFit.win.top >= -1 && landscapeFit.win.bottom <= landscapeFit.vh + 1,
            label + ' patente modal must fit in the 390px landscape height: ' + JSON.stringify(landscapeFit)
        );
        assert.ok(
            landscapeFit.win.scrollHeight <= landscapeFit.win.clientHeight + 1,
            label + ' patente modal must not overflow vertically: ' + JSON.stringify(landscapeFit)
        );
        assert.ok(landscapeFit.buttons.length >= 4, label + ' patente modal must show all action buttons');
        assert.ok(
            landscapeFit.buttons.every((btn) => btn.inViewport),
            label + ' patente actions must fit in 844x390 landscape: ' + JSON.stringify(landscapeFit)
        );
        assert.ok(
            landscapeFit.canvas && landscapeFit.actions && landscapeFit.canvas.right <= landscapeFit.actions.left + 2,
            label + ' patente canvas and actions must sit side-by-side in landscape: ' + JSON.stringify(landscapeFit)
        );
    }

    await page.goBack({ waitUntil: 'commit' });
    await page.waitForFunction(() => !document.getElementById('patente-modal'));
    assert.ok(await page.locator('.window.dlg-1').isVisible(), label + ' dashboard must remain visible after closing patente modal');

    await page.evaluate(() => {
        window.TabbozMobile.shareCard.openEventShareModal({
            title: 'Disastro del Giorno',
            location: 'Milano',
            message: 'Cronaca di Milano 97'
        });
    });
    await page.locator('#event-share-modal').waitFor({ state: 'visible' });
    const eventPreview = await page.locator('#event-share-modal .patente-preview-canvas').evaluate((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return {
            aspectRatio: style.aspectRatio,
            width: el.width,
            height: el.height,
            cssWidth: rect.width,
            cssHeight: rect.height
        };
    });
    assert.strictEqual(eventPreview.width, 900, label + ' event card canvas width must be 900');
    assert.strictEqual(eventPreview.height, 1100, label + ' event card canvas height must be 1100');
    const ratioToken = String(eventPreview.aspectRatio || '').replace(/\s+/g, '');
    const ratioOk = ratioToken === '900/1100'
        || Math.abs((eventPreview.cssWidth / eventPreview.cssHeight) - (900 / 1100)) < 0.03;
    assert.ok(
        ratioOk,
        label + ' event-share preview must use 900/1100 aspect ratio: ' + JSON.stringify(eventPreview)
    );
    await page.locator('#event-share-modal .patente-actions button', { hasText: 'Chiudi' }).tap();
    await page.waitForFunction(() => !document.getElementById('event-share-modal'));

    const introCard = page.locator('.dashboard-intro-card');
    if (await introCard.isVisible().catch(() => false)) {
        const dismissBtn = introCard.locator('.intro-dismiss-btn');
        await dismissBtn.scrollIntoViewIfNeeded();
        await dismissBtn.tap();
        await page.waitForFunction(() => !document.querySelector('.dashboard-intro-card'));
        const dismissed = await page.evaluate(() => localStorage.getItem('tabboz_mobile_intro_dismissed'));
        assert.strictEqual(dismissed, '1', label + ' intro dismiss must persist in localStorage');
    }
}

(async () => {
    clearShots();
    let browser;
    try {
        browser = await chromium.launch(launchOptions());

        const phone = await boot(browser, 390, 844);
        await assertSystemBack(phone);
        const panelPromise = phone.page.waitForSelector('#save-manager-modal');
        await phone.page.locator('#save-manager-open').tap();
        await panelPromise;
        const panel = await phone.page.locator('#save-manager-modal').innerText();
        assert.ok(panel.includes('Tizio Caio'), 'save panel should show the live name');
        assert.ok(panel.includes('10000 L.'), 'save panel should show the live money');
        assert.ok(!panel.includes('Tabbozzo'), 'save panel must not invent Tabbozzo');
        assert.ok(!/Data:\s*1\/10/.test(panel), 'save panel must not invent 1/10');

        await phone.page.locator('#save-manager-modal button', { hasText: 'Salva in questo Slot' }).first().tap();
        await phone.page.waitForFunction(() => {
            const raw = localStorage.getItem('tabboz_slot_1');
            if (!raw) return false;
            const data = JSON.parse(raw);
            return data && data.registry && Object.keys(data.registry).length > 5;
        }, undefined, { timeout: 15000 });

        await phone.page.locator('#save-manager-modal [data-action="close"]').tap();
        await phone.page.waitForFunction(() => !document.getElementById('save-manager-modal'));
        // Measure while the dashboard is the visible window. Opening Scuola
        // hides dialog 1, and a hidden name has an empty box.
        const nameHit = await phone.page.evaluate(() => {
            const name = document.querySelector('.dlg-1 .control102').getBoundingClientRect();
            const save = document.getElementById('save-manager-open').getBoundingClientRect();
            const overlapsBox = (a, b) => !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
            return {
                overlap: name.width > 0 && name.height > 0 && overlapsBox(name, save),
                name: { x: name.x, y: name.y, w: name.width, h: name.height },
                save: { x: save.x, y: save.y, w: save.width, h: save.height }
            };
        });
        assert.ok(nameHit.name.w > 0 && nameHit.name.h > 0, 'dashboard name has no box');
        assert.strictEqual(nameHit.overlap, false, 'save button covers the name ' + JSON.stringify(nameHit));

        // After the pristine save-panel identity checks: opening Cerca nuova
        // advances the calendar from 30/9 to 1/10, which would look like the
        // old "invented 1/10" bug if this ran first.
        await assertPinnedActions(phone);
        await assertViralFeatures(phone.page, '390x844');
        await assertPalestraFits(phone.page, '390x844');

        await phone.page.locator('button', { hasText: 'Scuola' }).tap();
        const studia = phone.page.locator('button', { hasText: 'Studia' });
        await studia.waitFor();
        const studiaBox = await studia.boundingBox();
        const viewport = phone.page.viewportSize();
        assert.ok(studiaBox, 'Studia has no box');
        assert.ok(
            studiaBox.y >= -1 && studiaBox.y + studiaBox.height <= viewport.height + 1,
            'Studia must be on screen'
        );

        const closeHit = await phone.page.evaluate(() => {
            const save = document.getElementById('save-manager-open').getBoundingClientRect();
            const close = document.querySelector('.dlg-10 .control61536');
            const cb = close ? close.getBoundingClientRect() : null;
            const overlapsBox = (a, b) => !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);
            return {
                overlap: cb ? overlapsBox(cb, save) : true,
                close: cb ? { x: cb.x, y: cb.y, w: cb.width, h: cb.height } : null,
                save: { x: save.x, y: save.y, w: save.width, h: save.height }
            };
        });
        assert.ok(closeHit.close && closeHit.close.w > 0, 'Chiudi has no box');
        assert.strictEqual(closeHit.overlap, false, 'save button covers Chiudi ' + JSON.stringify(closeHit));
        assert.deepStrictEqual(phone.errors, []);
        assert.deepStrictEqual(phone.dialogs, []);

        await phone.page.locator('.dlg-10 .control61536').tap();
        await phone.page.waitForFunction(() => !document.querySelector('.window.dlg-10'));
        await phone.page.locator('#save-manager-open').tap();
        await phone.page.waitForSelector('#save-manager-modal');
        for (let k = 0; k < 2; k++) {
            await phone.page.locator('#save-manager-modal button', { hasText: 'Salva in questo Slot' }).first().tap();
            await phone.page.waitForTimeout(150);
        }
        await phone.page.locator('#save-manager-modal button', { hasText: 'Sovrascrivi' }).first().tap();
        await phone.page.waitForTimeout(150);
        await phone.page.locator('#save-manager-modal button', { hasText: '✕' }).nth(1).tap();
        await phone.page.waitForTimeout(150);
        await phone.page.locator('#save-manager-modal button', { hasText: 'Sovrascrivi' }).first().tap();
        await phone.page.waitForTimeout(150);
        await phone.page.locator('#save-manager-modal [data-action="close"]').tap();
        await phone.page.waitForFunction(() => !document.getElementById('save-manager-modal'));

        await phone.page.locator('.dashboard-nav-grid button', { hasText: 'Lavoro' }).tap();
        await phone.page.locator('button', { hasText: 'Licenziati' }).tap();
        const msgBox = phone.page.locator('#tm-overlays .window.messagebox');
        await msgBox.waitFor({ state: 'visible' });
        const msgId = await msgBox.getAttribute('id');
        assert.notStrictEqual(msgId, 'win0', 'messagebox must receive a valid non-zero hWnd');
        const msgFit = await phone.page.evaluate(() => {
            const m = document.querySelector('#tm-overlays .window.messagebox');
            const c = m.querySelector('.content');
            const orig = c.innerText;
            c.innerText = orig + '\n\n' + Array(30).fill('Errore irrecuperabile: Quando andrai meglio a scuola potrai avere più soldi.').join(' ');
            const r = m.getBoundingClientRect();
            const ok = m.querySelector('button.control1').getBoundingClientRect();
            const tb = m.querySelector('.title-bar').getBoundingClientRect();
            c.innerText = orig;
            return {
                y: r.y,
                bottom: r.y + r.height,
                w: r.width,
                okBottom: ok.y + ok.height,
                tbTop: tb.y,
                vh: window.innerHeight
            };
        });
        assert.ok(msgFit.w >= 300, 'messagebox should use available width: ' + JSON.stringify(msgFit));
        assert.ok(msgFit.y >= 0 && msgFit.bottom <= msgFit.vh, 'long messagebox must fit inside viewport: ' + JSON.stringify(msgFit));
        assert.ok(msgFit.tbTop >= 0 && msgFit.okBottom <= msgFit.vh, 'messagebox title bar and OK must stay visible: ' + JSON.stringify(msgFit));
        await phone.page.waitForTimeout(450);
        await msgBox.locator('button', { hasText: 'OK' }).tap();
        await phone.page.waitForFunction(() => !document.querySelector('#tm-overlays .window.messagebox'));

        await phone.page.evaluate(() => {
            const prefix = 'HKEY_CURRENT_USER\\Software\\Obscured Truckware\\Tabboz Simulator 32\\';
            localStorage.setItem(prefix + 'Soldi', '{"":"500"}');
            localStorage.setItem(prefix + 'Fortuna', '{"":"100"}');
            localStorage.setItem(prefix + 'Giorno', '{"":"2"}');
            localStorage.setItem(prefix + 'Mese', '{"":"10"}');
            localStorage.setItem(prefix + 'GiornoSet', '{"":"1"}');
        });
        await phone.page.reload({ waitUntil: 'domcontentloaded' });
        const startShop = phone.page.locator('button', { hasText: 'TOCCA PER GIOCARE' });
        await startShop.waitFor({ state: 'visible' });
        await startShop.tap();
        await phone.page.locator('.dashboard-nav-grid button', { hasText: 'Negozi' }).waitFor({ state: 'visible' });
        await phone.page.locator('.dashboard-nav-grid button', { hasText: 'Negozi' }).tap();
        await phone.page.locator('.window.dlg-8').waitFor({ state: 'visible' });
        const parseLire = (s) => parseInt(String(s).replace(/[^\d]/g, ''), 10);
        const soldiBefore = parseLire(await phone.page.locator('.window.dlg-8 .control120').innerText());
        const blueRider = phone.page.locator('.window.dlg-8 button', { hasText: 'Blue Rider' });
        await blueRider.scrollIntoViewIfNeeded();
        await blueRider.tap();
        await phone.page.locator('.window.dlg-84').waitFor({ state: 'visible' });
        await phone.page.waitForTimeout(50);
        await phone.page.locator('.window.dlg-84 button.control1').tap();
        for (let k = 0; k < 4; k++) {
            if (await phone.page.locator('.window.dlg-8.active-window').count()) break;
            const mbBtn = phone.page.locator('#tm-overlays .window.messagebox button.control1, #tm-overlays .window.messagebox button.control6').first();
            if (await mbBtn.isVisible().catch(() => false)) {
                await phone.page.waitForTimeout(450);
                await mbBtn.tap();
            } else {
                const evBtn = phone.page.locator('#screen .window.active-window:not(.dlg-8):not(.dlg-84) button.control1, #screen .window.active-window:not(.dlg-8):not(.dlg-84) button.control2').first();
                if (await evBtn.isVisible().catch(() => false)) await evBtn.tap();
            }
            await phone.page.waitForTimeout(200);
        }
        await phone.page.waitForFunction(() => !document.querySelector('.window.dlg-84'));
        const soldiAfter = parseLire(await phone.page.locator('.window.dlg-8 .control120').innerText());
        assert.ok(soldiAfter < soldiBefore, 'buying pre-selected shop item without touching a card must decrease Soldi (' + soldiBefore + ' -> ' + soldiAfter + ')');

        await phone.page.evaluate(() => {
            const prefix = 'HKEY_CURRENT_USER\\Software\\Obscured Truckware\\Tabboz Simulator 32\\';
            localStorage.setItem(prefix + 'Giorno', '{"":"7"}');
            localStorage.setItem(prefix + 'Mese', '{"":"12"}');
        });
        await phone.page.reload({ waitUntil: 'domcontentloaded' });
        const holidayBox = phone.page.locator('#tm-overlays .window.messagebox');
        await holidayBox.waitFor({ state: 'visible' });
        await phone.page.waitForTimeout(450);
        await holidayBox.locator('button', { hasText: 'OK' }).tap();
        await phone.page.locator('button', { hasText: 'TOCCA PER GIOCARE' }).waitFor({ state: 'visible' });
        assert.deepStrictEqual(phone.errors, []);
        await phone.context.close();

        const sfxSession = await boot(browser, 390, 844, BASE, 'sfx');
        const sfxToggle = sfxSession.page.locator('#dashboard-sfx-toggle');
        await sfxToggle.waitFor({ state: 'visible' });
        await sfxToggle.tap();
        assert.strictEqual((await sfxToggle.textContent()).trim(), '🔇', 'SFX toggle must become muted after tap');
        const sfxStored = await sfxSession.page.evaluate(() => localStorage.getItem('tabboz_mobile_sfx_enabled'));
        assert.strictEqual(sfxStored, '0', 'SFX mute state must be saved as 0 in localStorage');
        await sfxSession.page.reload({ waitUntil: 'domcontentloaded' });
        const startSfxReload = sfxSession.page.locator('button', { hasText: 'TOCCA PER GIOCARE' });
        await startSfxReload.waitFor({ state: 'visible', timeout: 45000 });
        await startSfxReload.tap();
        await sfxSession.page.locator('.dashboard-nav-grid button', { hasText: 'Scuola' }).waitFor({
            state: 'visible',
            timeout: 20000
        });
        await sfxToggle.waitFor({ state: 'visible' });
        assert.strictEqual((await sfxToggle.textContent()).trim(), '🔇', 'SFX toggle must stay muted after reload');
        const sfxStoredAfterReload = await sfxSession.page.evaluate(() => localStorage.getItem('tabboz_mobile_sfx_enabled'));
        assert.strictEqual(sfxStoredAfterReload, '0', 'SFX localStorage value must remain 0 after reload');
        assert.deepStrictEqual(sfxSession.errors, []);
        assert.deepStrictEqual(sfxSession.dialogs, []);
        await sfxSession.context.close();

        const sfidaToken = encodeSfida({
            name: 'Beppe 97',
            soldiLire: 250000,
            figosita: 60,
            reputazione: 70,
            studio: 50,
            hasScooter: true,
            hasTipa: false
        });
        const sfidaSession = await boot(browser, 390, 844, BASE + '?sfida=' + encodeURIComponent(sfidaToken), 'sfida');
        const sfidaBanner = sfidaSession.page.locator('#sfida-banner');
        await sfidaBanner.waitFor({ state: 'visible' });
        const sfidaText = await sfidaBanner.innerText();
        assert.ok(sfidaText.includes('Sfida di Beppe 97'), 'sfida banner must include challenger name: ' + sfidaText);
        assert.ok(sfidaText.includes('Tu:'), 'sfida banner must include player comparison: ' + sfidaText);
        const sfidaDismiss = sfidaBanner.locator('.sfida-dismiss-btn');
        await sfidaDismiss.scrollIntoViewIfNeeded();
        await sfidaDismiss.tap();
        await sfidaSession.page.waitForFunction(() => !document.getElementById('sfida-banner'));
        assert.deepStrictEqual(sfidaSession.errors, []);
        assert.deepStrictEqual(sfidaSession.dialogs, []);
        await sfidaSession.context.close();

        const land = await boot(browser, 844, 390);
        await assertSystemBack(land);
        await assertPinnedActions(land);
        await land.page.locator('.dashboard-nav-grid button').nth(7).waitFor();
        const nav = await land.page.locator('.dashboard-nav-grid button').evaluateAll((buttons) => {
            return buttons.map((b) => {
                const r = b.getBoundingClientRect();
                return r.width > 0 && r.top >= -1 && r.bottom <= window.innerHeight + 2;
            });
        });
        assert.strictEqual(nav.length, 8);
        assert.ok(nav.every(Boolean), 'landscape dashboard buttons must be on screen');
        await assertViralFeatures(land.page, '844x390');
        await assertPalestraFits(land.page, '844x390');
        assert.deepStrictEqual(land.errors, []);
        assert.deepStrictEqual(land.dialogs, []);
        await land.context.close();

        const shortPortrait = await boot(browser, 360, 640);
        await assertSystemBack(shortPortrait);
        await assertPinnedActions(shortPortrait);
        await shortPortrait.page.locator('.dashboard-nav-grid button').nth(7).waitFor();
        const shortHits = await shortPortrait.page.evaluate(() => {
            const buttons = [
                ...document.querySelectorAll('.dashboard-nav-grid button'),
                ...document.querySelectorAll('.window.dlg-1 button.control120')
            ];
            return buttons.map((b) => {
                const r = b.getBoundingClientRect();
                const cx = r.left + r.width / 2;
                const cy = r.top + r.height / 2;
                const inViewport = r.width > 0 && r.height > 0 && r.top >= -1 && r.bottom <= window.innerHeight + 1 && r.left >= -1 && r.right <= window.innerWidth + 1;
                const hit = inViewport ? document.elementFromPoint(cx, cy) : null;
                return {
                    label: (b.innerText || '').replace(/\s+/g, ' ').trim(),
                    top: Math.round(r.top),
                    bottom: Math.round(r.bottom),
                    ok: Boolean(hit && (hit === b || b.contains(hit)))
                };
            });
        });
        assert.strictEqual(shortHits.length, 9, 'expected 8 nav buttons + Info button at 360x640');
        assert.ok(shortHits.every((h) => h.ok), '360x640 dashboard buttons must pass elementFromPoint: ' + JSON.stringify(shortHits));
        await assertViralFeatures(shortPortrait.page, '360x640');
        await assertPalestraFits(shortPortrait.page, '360x640');
        await assertJobOfferButtonsFit(shortPortrait.page, '360x640');
        assert.deepStrictEqual(shortPortrait.errors, []);
        assert.deepStrictEqual(shortPortrait.dialogs, []);
        await shortPortrait.context.close();

        const complianceCtx = await browser.newContext({
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: true,
            deviceScaleFactor: 1
        });
        const compliancePage = await complianceCtx.newPage();
        compliancePage.setDefaultTimeout(20000);
        const allowedOrigin = new URL(BASE).origin;
        const thirdPartyRequests = [];
        compliancePage.on('request', (req) => {
            const url = req.url();
            if (/^https?:\/\//i.test(url) && new URL(url).origin !== allowedOrigin) {
                thirdPartyRequests.push(url);
            }
        });
        openPages.push({ page: compliancePage, label: 'compliance', errors: [], dialogs: [], consoleErrors: [] });

        const rootUrl = BASE.replace(/\/mobile\/?$/, '/');
        await compliancePage.goto(rootUrl, { waitUntil: 'domcontentloaded' });
        await compliancePage.waitForTimeout(300);

        const privacyResp = await compliancePage.goto(BASE + 'privacy.html', { waitUntil: 'domcontentloaded' });
        assert.ok(privacyResp && privacyResp.status() === 200, 'privacy.html must return HTTP 200');
        const privacyText = await compliancePage.locator('body').innerText();
        assert.ok(privacyText.includes('Privacy & Info Legali'), 'privacy.html must contain Privacy & Info Legali');
        assert.ok(privacyText.includes('GDPR'), 'privacy.html must contain GDPR');

        await compliancePage.goto(BASE, { waitUntil: 'domcontentloaded' });
        const splashPrivacy = compliancePage.locator('a.splash-privacy-link[href="privacy.html"]');
        await splashPrivacy.waitFor({ state: 'visible', timeout: 45000 });

        assert.deepStrictEqual(thirdPartyRequests, [], 'must make zero third-party requests: ' + JSON.stringify(thirdPartyRequests));
        const cookies = await complianceCtx.cookies();
        assert.deepStrictEqual(cookies, [], 'must set zero cookies: ' + JSON.stringify(cookies));
        await complianceCtx.close();

        console.log('e2e ok');
    } catch (err) {
        await capture(err);
        console.error(err);
        process.exitCode = 1;
    } finally {
        if (browser) await browser.close().catch(() => {});
    }
})();
