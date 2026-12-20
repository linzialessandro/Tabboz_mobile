'use strict';

/**
 * Headless tests for the mobile layer (no browser, no WASM).
 * Run: node mobile/js/test.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = __dirname;

global.window = global;
global.self = global;
global.document = undefined;

function load(rel) {
    const file = path.join(ROOT, rel);
    vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
}

load('version.js');
load('config.js');
load('ui-kit.js');
load('share-card.js');
load('screens/register.js');
load('screens/home.js');
load('screens/life.js');
load('screens/shops.js');
load('screens/jobs.js');
load('screens/phone.js');
load('screens/events.js');
load('save-manager.js');

const TM = global.TabbozMobile;
const {
    validateSaveData,
    parseSaveJson,
    isAllowedRegistryKey,
    formatLire,
    SAVE
} = require('./save-manager.js');
const {
    parseNumberFromText,
    readLiveStats,
    computeTabbozRank,
    computeBadges,
    formatDeltaPill,
    buildShareText,
    encodeSfida,
    decodeSfida,
    buildSfidaUrl,
    buildSfidaShareText
} = require('./share-card.js');
const sfx = require('./sfx.js');

let passed = 0;
function test(name, fn) {
    fn();
    passed += 1;
    console.log('ok', name);
}

const PREFIX = SAVE.REG_PREFIX;

function validSave(extraKeys) {
    const registry = {};
    registry[PREFIX + '\\Nome'] = '{"value":"Piero"}';
    Object.assign(registry, extraKeys || {});
    return { meta: { name: 'Piero' }, registry };
}

test('version.js is the single ASSET_VERSION source', () => {
    assert.strictEqual(typeof TM.ASSET_VERSION, 'string');
    assert.ok(/^\d+$/.test(TM.ASSET_VERSION));
    const versionSrc = fs.readFileSync(path.join(ROOT, 'version.js'), 'utf8');
    const configSrc = fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8');
    const swSrc = fs.readFileSync(path.join(ROOT, '..', 'sw.js'), 'utf8');
    assert.ok(versionSrc.indexOf("ASSET_VERSION = '" + TM.ASSET_VERSION + "'") !== -1);
    assert.ok(configSrc.indexOf('ASSET_VERSION') === -1);
    assert.ok(swSrc.indexOf('importScripts') !== -1);
    assert.ok(swSrc.indexOf("ASSET_VERSION = '") === -1);
});

test('accepts a well-formed registry save', () => {
    assert.strictEqual(validateSaveData(validSave()), null);
    const parsed = parseSaveJson(JSON.stringify(validSave()));
    assert.strictEqual(parsed.registry[PREFIX + '\\Nome'], '{"value":"Piero"}');
});

test('rejects missing registry', () => {
    assert.ok(validateSaveData({ meta: {} }));
    assert.ok(validateSaveData(null));
    assert.ok(validateSaveData([]));
});

test('rejects keys outside the Tabboz registry prefix', () => {
    assert.ok(validateSaveData(validSave({ HACKED: '1' })));
    assert.strictEqual(isAllowedRegistryKey('HACKED'), false);
    assert.strictEqual(isAllowedRegistryKey(PREFIX + '\\Soldi'), true);
});

test('rejects slot metadata keys and prototype pollution', () => {
    assert.strictEqual(isAllowedRegistryKey(SAVE.SLOTS_KEY), false);
    assert.strictEqual(isAllowedRegistryKey(SAVE.SLOT_PREFIX + '1'), false);
    assert.throws(
        () => parseSaveJson('{"registry":{"__proto__":{"x":1}}}'),
        /non valido|non consentite|non contiene dati/i
    );
});

test('invalid JSON keeps the parser error as cause', () => {
    assert.throws(() => parseSaveJson('{'), (err) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /non valido/);
        assert.ok(err.cause instanceof SyntaxError);
        return true;
    });
});

test('rejects oversized payloads and non-string values', () => {
    assert.throws(() => parseSaveJson('x'.repeat(SAVE.MAX_BYTES + 1)), /troppo grande/);
    const tooBig = validSave();
    tooBig.registry[PREFIX + '\\Nome'] = 'y'.repeat(SAVE.MAX_VALUE_LENGTH + 1);
    assert.ok(validateSaveData(tooBig));
    const nested = validSave();
    nested.registry[PREFIX + '\\Nome'] = { nested: true };
    assert.ok(validateSaveData(nested));
});

test('formatLire matches the engine thousands-of-lire display', () => {
    assert.strictEqual(formatLire('10'), '10000 L.');
    assert.strictEqual(formatLire(0), '0 L.');
    assert.strictEqual(formatLire('0'), '0 L.');
    assert.strictEqual(formatLire(null), null);
    assert.strictEqual(formatLire(''), null);
});

test('sanitizeItalianText decodes CP1252 escapes', () => {
    assert.strictEqual(TM.ui.sanitizeItalianText('perch\\xE9'), 'perché');
    assert.strictEqual(TM.ui.sanitizeItalianText('l\\x27isola'), "l'isola");
});

test('parseWindowHwnd only accepts winN ids', () => {
    assert.strictEqual(TM.ui.parseWindowHwnd({ id: 'win12' }), 12);
    assert.strictEqual(TM.ui.parseWindowHwnd({ id: 'win' }), null);
    assert.strictEqual(TM.ui.parseWindowHwnd({ id: 'save-manager-modal' }), null);
    assert.strictEqual(TM.ui.parseWindowHwnd({ id: 'wall3' }), null);
});

test('isCommandSource ignores static dlg_items', () => {
    const btn = { tagName: 'BUTTON', getAttribute: () => 'BorBtn' };
    const stat = { tagName: 'DIV', classList: { contains: () => true }, getAttribute: () => 'STATIC' };
    assert.strictEqual(TM.ui.isCommandSource(btn), true);
    assert.strictEqual(TM.ui.isCommandSource(stat), false);
});

test('extractControlId reads only .controlN', () => {
    const id = TM.ui.extractControlId;
    assert.strictEqual(id('dlg_item control101 mobile-btn'), 101);
    assert.strictEqual(id('button_ok dlg_item control1'), 1);
    assert.strictEqual(id('control61536 close-btn'), 61536);
    assert.strictEqual(id('window dlg-1'), null);
    assert.strictEqual(id('menu106'), null);
    assert.strictEqual(id('control'), null);
    assert.strictEqual(id(null), null);
    assert.strictEqual(id({}), null);
});

test('escapeHtml encodes markup', () => {
    assert.strictEqual(TM.ui.escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
    assert.strictEqual(TM.ui.escapeHtml('a&b'), 'a&amp;b');
});

test('home dialogs resolve to named transformers', () => {
    assert.strictEqual(TM.resolveTransformer(1).name, 'transformDashboard');
    assert.strictEqual(TM.resolveTransformer(2).name, 'transformAbout');
    assert.strictEqual(TM.resolveTransformer(12).name, 'transformSplash');
    assert.strictEqual(TM.resolveTransformer(16).name, 'transformExitSession');
});

test('shop / scooter ranges resolve', () => {
    assert.strictEqual(TM.resolveTransformer(8).name, 'transformNegoziMenu');
    assert.strictEqual(TM.resolveTransformer(80).name, 'transformShop');
    assert.strictEqual(TM.resolveTransformer(86).name, 'transformShop');
    assert.strictEqual(TM.resolveTransformer(7).name, 'transformScooter');
    assert.strictEqual(TM.resolveTransformer(71).name, 'transformScooterShop');
    assert.strictEqual(TM.resolveTransformer(75).name, 'transformScooterShowroom');
    assert.strictEqual(TM.resolveTransformer(89).name, 'transformPalestra');
});

test('life / jobs / phone / events resolve', () => {
    assert.strictEqual(TM.resolveTransformer(10).name, 'transformScuola');
    assert.strictEqual(TM.resolveTransformer(190).name, 'transformTipa');
    assert.strictEqual(TM.resolveTransformer(200).name, 'transformJobQuiz');
    assert.strictEqual(TM.resolveTransformer(210).name, 'transformCompanyList');
    assert.strictEqual(TM.resolveTransformer(390).name, 'transformJobOffer');
    assert.strictEqual(TM.resolveTransformer(120).name, 'transformCellulare');
    assert.strictEqual(TM.resolveTransformer(121).name, 'transformCompraCellulare');
    assert.strictEqual(TM.resolveTransformer(123).name, 'transformRicaricaCellulare');
    assert.strictEqual(TM.resolveTransformer(104).name, 'transformEventBeatdown');
});

test('unknown dialogs use the generic transformer', () => {
    assert.strictEqual(TM.resolveTransformer(14).name, 'transformGeneric');
    assert.strictEqual(TM.resolveTransformer(15).name, 'transformGeneric');
    assert.strictEqual(TM.resolveTransformer(17).name, 'transformGeneric');
    assert.strictEqual(TM.resolveTransformer(9999).name, 'transformGeneric');
});

test('personal info is not transformed as scuola', () => {
    assert.strictEqual(TM.resolveTransformer(10).name, 'transformScuola');
    assert.notStrictEqual(TM.resolveTransformer(11).name, 'transformScuola');
});

test('metallaro events use beatdown; dialog 96 does not', () => {
    assert.strictEqual(TM.resolveTransformer(100).name, 'transformEventBeatdown');
    assert.strictEqual(TM.resolveTransformer(107).name, 'transformEventBeatdown');
    assert.notStrictEqual(TM.resolveTransformer(96).name, 'transformEventBeatdown');
});

test('dismiss helpers exist on the UI kit', () => {
    assert.strictEqual(typeof TM.ui.installCloseButton, 'function');
    assert.strictEqual(typeof TM.ui.ensureDismissable, 'function');
    assert.strictEqual(typeof TM.ui.hideBrokenCoordinates, 'function');
    assert.strictEqual(typeof TM.ui.overlayRoot, 'function');
});

test('every known dialog ID has a function transformer', () => {
    const ids = TM.KNOWN_DIALOGS;
    assert.ok(ids.length > 40);
    ids.forEach((id) => {
        const fn = TM.resolveTransformer(id);
        assert.strictEqual(typeof fn, 'function', 'missing transformer for dialog ' + id);
    });
    const registered = TM.registeredDialogIds();
    [1, 4, 7, 80, 89, 110, 120, 200, 390].forEach((id) => {
        assert.ok(registered.indexOf(id) !== -1, 'not registered: ' + id);
    });
});

test('version.js lists every screen and css file that exists', () => {
    const versionSrc = fs.readFileSync(path.join(ROOT, 'version.js'), 'utf8');
    const screens = fs.readdirSync(path.join(ROOT, 'screens')).filter((f) => f.endsWith('.js'));
    screens.forEach((file) => {
        assert.ok(versionSrc.indexOf('screens/' + file) !== -1, 'version.js missing ' + file);
    });
    const css = fs.readdirSync(path.join(ROOT, '..', 'css')).filter((f) => f.endsWith('.css') && f !== 'mobile.css');
    css.forEach((file) => {
        assert.ok(versionSrc.indexOf('css/' + file) !== -1, 'version.js missing css ' + file);
    });
});

test('home.css defines compact dashboard rules for short portrait and landscape viewports', () => {
    const homeCss = fs.readFileSync(path.join(ROOT, '..', 'css', 'home.css'), 'utf8');
    assert.ok(/@media\s*\(max-height:\s*760px\)/.test(homeCss), 'missing short-portrait media query in home.css');
    assert.ok(/@media\s*\(max-height:\s*520px\)/.test(homeCss), 'missing landscape media query in home.css');
});

test('KNOWN_WAVS in win32-bridge.js matches resources/wavs', () => {
    const src = fs.readFileSync(path.join(ROOT, 'win32-bridge.js'), 'utf8');
    const m = src.match(/KNOWN_WAVS = new Set\(\[([^\]]*)\]\)/);
    assert.ok(m, 'KNOWN_WAVS list not found');
    const listed = m[1].split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean).sort();
    const files = fs.readdirSync(path.join(ROOT, '..', '..', 'resources', 'wavs'))
        .filter((f) => f.toLowerCase().endsWith('.wav')).map((f) => f.toLowerCase()).sort();
    assert.deepStrictEqual(listed, files);
});

test('share-card parseNumberFromText parses formatted lire, k suffix, and empty inputs', () => {
    assert.strictEqual(parseNumberFromText('10.000 L.'), 10000);
    assert.strictEqual(parseNumberFromText('15k L.'), 15000);
    assert.strictEqual(parseNumberFromText('2,5k'), 2500);
    assert.strictEqual(parseNumberFromText('42/100'), 42);
    assert.strictEqual(parseNumberFromText(-7), -7);
    assert.strictEqual(parseNumberFromText(null), 0);
    assert.strictEqual(parseNumberFromText(''), 0);
});

test('share-card computeTabbozRank covers low, mid, and legend tiers', () => {
    const low = computeTabbozRank({
        figosita: 0,
        reputazione: 0,
        studio: 0,
        soldiLire: 0,
        hasScooter: false,
        hasTipa: false
    });
    assert.strictEqual(low.tier, 1);
    assert.strictEqual(low.title, 'Pivello di Viale Faenza');

    const mid = computeTabbozRank({
        figosita: 30,
        reputazione: 30,
        studio: 25,
        soldiLire: 50000,
        hasScooter: false,
        hasTipa: false
    });
    assert.strictEqual(mid.tier, 3);
    assert.strictEqual(mid.title, 'Zarro & Fiero');

    const legend = computeTabbozRank({
        figosita: 100,
        reputazione: 100,
        studio: 100,
        soldiLire: 1500000,
        hasScooter: true,
        hasTipa: true
    });
    assert.strictEqual(legend.tier, 6);
    assert.strictEqual(legend.title, 'Leggenda della Periferia');
});

test('share-card computeBadges reflects scooter, tipa, money, and vibe', () => {
    const starter = computeBadges({
        hasScooter: false,
        hasTipa: false,
        soldiLire: 10000,
        figosita: 10,
        studio: 10
    });
    assert.deepStrictEqual(starter, ['🚶 Appiedato', '💔 Rimbalzato', '🪙 Al Verde', '📚 A Rischio']);

    const pro = computeBadges({
        hasScooter: true,
        hasTipa: true,
        soldiLire: 600000,
        figosita: 80,
        studio: 40
    });
    assert.deepStrictEqual(pro, ['🛵 Motorizzato', '💋 Fidanzato', '💸 Nababbo', '🔥 Figo Vero']);
});

test('share-card formatDeltaPill formats lire, points, and ignores zero', () => {
    assert.strictEqual(formatDeltaPill('L.', 10000, true), '+10k L.');
    assert.strictEqual(formatDeltaPill('L.', -2500, true), '-2.5k L.');
    assert.strictEqual(formatDeltaPill('Fig', 5, false), '+5 Fig');
    assert.strictEqual(formatDeltaPill('Rep', -3, false), '-3 Rep');
    assert.strictEqual(formatDeltaPill('Studio', 0, false), null);
});

test('share-card buildShareText includes title, name, rank, stats, and URL', () => {
    const stats = {
        name: 'Tizio Caio',
        soldiText: '50000 L.',
        soldiLire: 50000,
        figosita: 45,
        reputazione: 55,
        studio: 60,
        hasScooter: true,
        hasTipa: false
    };
    const rank = computeTabbozRank(stats);
    const text = buildShareText(stats, rank);
    assert.ok(text.includes('PATENTE DEL TABBOZZO'));
    assert.ok(text.includes('Tizio Caio'));
    assert.ok(text.includes(rank.title));
    assert.ok(text.includes('50000 L.'));
    assert.ok(text.includes('https://linzialessandro.github.io/Tabboz_mobile/mobile/'));
});

test('share-card readLiveStats ignores empty object registry entries', () => {
    const store = {
        [PREFIX + '\\Nometipa']: '{}',
        [PREFIX + '\\Scooter']: '{"type":1}'
    };
    const mockStorage = {
        getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null)
    };
    const stats = readLiveStats(null, mockStorage);
    assert.strictEqual(stats.tipa, 'Nessuna');
    assert.strictEqual(stats.hasTipa, false);
    assert.notStrictEqual(stats.tipa, '[object Object]');
    assert.strictEqual(stats.scooter, 'Nessuno');
    assert.strictEqual(stats.hasScooter, false);
});

test('share-card encodeSfida / decodeSfida round-trips Italian and unicode names', () => {
    const stats = {
        name: 'Nicolò Èrà',
        soldiLire: 250000,
        figosita: 60,
        reputazione: 70,
        studio: 50,
        hasScooter: true,
        hasTipa: false
    };
    const rank = computeTabbozRank(stats);
    const token = encodeSfida(stats);
    assert.strictEqual(typeof token, 'string');
    assert.ok(token.length > 0 && token.length <= 600);
    const decoded = decodeSfida(token);
    assert.deepStrictEqual(decoded, {
        n: 'Nicolò Èrà',
        r: rank.title,
        s: rank.score,
        l: 250000,
        f: 60,
        p: 70,
        u: 50
    });
});

test('share-card decodeSfida rejects malformed, invalid, oversized, or incomplete tokens', () => {
    const toB64Url = (str) => Buffer.from(str, 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '');

    assert.strictEqual(decodeSfida(''), null);
    assert.strictEqual(decodeSfida(null), null);
    assert.strictEqual(decodeSfida(undefined), null);
    assert.strictEqual(decodeSfida(12345), null);
    assert.strictEqual(decodeSfida({}), null);
    assert.strictEqual(decodeSfida('A'.repeat(601)), null);
    assert.strictEqual(decodeSfida('!!!not-base64!!!'), null);
    assert.strictEqual(decodeSfida('A'), null);
    assert.strictEqual(decodeSfida(toB64Url('[1,2,3]')), null);
    assert.strictEqual(decodeSfida(toB64Url('"hello"')), null);
    assert.strictEqual(decodeSfida(toB64Url('42')), null);
    assert.strictEqual(decodeSfida(toB64Url('null')), null);
    assert.strictEqual(decodeSfida(toB64Url(JSON.stringify({ n: 'Piero', r: 'Zarro', s: 50 }))), null);
    assert.strictEqual(
        decodeSfida(toB64Url(JSON.stringify({ n: 'Piero', r: 'Zarro', s: '50', l: 0, f: 0, p: 0, u: 0 }))),
        null
    );
});

test('share-card encodeSfida / decodeSfida sanitizes XSS chars and truncates long names', () => {
    const xssToken = encodeSfida({
        name: '<script>"alert(\'1\')"\u0000\u0007</script>',
        soldiLire: 10000,
        figosita: 10,
        reputazione: 20,
        studio: 30
    });
    const xssDecoded = decodeSfida(xssToken);
    assert.ok(xssDecoded);
    assert.strictEqual(xssDecoded.n.includes('<'), false);
    assert.strictEqual(xssDecoded.n.includes('>'), false);
    assert.strictEqual(xssDecoded.n.includes('"'), false);
    assert.strictEqual(xssDecoded.n.includes("'"), false);
    assert.strictEqual(xssDecoded.n.includes('\u0000'), false);
    assert.strictEqual(xssDecoded.n.includes('\u0007'), false);

    const longName = 'SuperTabbozzoDiVialeFaenza1997ExtraLong';
    const longDecoded = decodeSfida(encodeSfida({
        name: longName,
        soldiLire: 10000,
        figosita: 10,
        reputazione: 20,
        studio: 30
    }));
    assert.ok(longDecoded);
    assert.ok(longDecoded.n.length <= 24);
    assert.strictEqual(longDecoded.n, longName.slice(0, 24));
});

test('share-card buildSfidaUrl produces a valid sfida URL with a decodable token', () => {
    const stats = {
        name: 'Beppe 97',
        soldiLire: 250000,
        figosita: 60,
        reputazione: 70,
        studio: 50,
        hasScooter: true,
        hasTipa: false
    };
    const prefix = 'https://linzialessandro.github.io/Tabboz_mobile/mobile/?sfida=';
    const url = buildSfidaUrl(stats);
    assert.ok(url.startsWith(prefix), 'sfida URL must start with ' + prefix);
    const token = url.slice(prefix.length);
    const decoded = decodeSfida(token);
    assert.ok(decoded);
    assert.strictEqual(decoded.n, 'Beppe 97');
    assert.strictEqual(decoded.l, 250000);
});

test('share-card buildSfidaShareText includes name, rank, score, and sfida URL', () => {
    const stats = {
        name: 'Beppe 97',
        soldiLire: 250000,
        figosita: 60,
        reputazione: 70,
        studio: 50,
        hasScooter: true,
        hasTipa: false
    };
    const rank = computeTabbozRank(stats);
    const text = buildSfidaShareText(stats, rank);
    assert.ok(text.includes('Beppe 97'));
    assert.ok(text.includes(rank.title));
    assert.ok(text.includes(String(rank.score)));
    assert.ok(text.includes(buildSfidaUrl(stats)));
});

test('sfx storage toggle and graceful Node no-ops without AudioContext', () => {
    const store = {};
    const mockStorage = {
        getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
        setItem: (key, value) => { store[key] = String(value); }
    };

    assert.strictEqual(sfx.isEnabled(mockStorage), true);
    assert.strictEqual(sfx.setEnabled(false, mockStorage), false);
    assert.strictEqual(sfx.isEnabled(mockStorage), false);
    assert.strictEqual(store[sfx.STORAGE_KEY], '0');
    assert.strictEqual(sfx.toggleEnabled(mockStorage), true);
    assert.strictEqual(sfx.isEnabled(mockStorage), true);
    assert.strictEqual(store[sfx.STORAGE_KEY], '1');
    assert.strictEqual(sfx.toggleEnabled(mockStorage), false);
    assert.strictEqual(sfx.isEnabled(mockStorage), false);

    assert.doesNotThrow(() => {
        sfx.unlock();
        sfx.playTap();
        sfx.playCash();
        sfx.playPositive();
        sfx.playNegative();
        sfx.playFanfare();
    });
});

console.log('\n' + passed + ' tests passed');
