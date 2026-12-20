/**
 * Tabboz Simulator Mobile - Patente del Tabbozzo (Share Card)
 *
 * Generates a retro-90s shareable "Patente del Tabbozzo" PNG card from live
 * player stats, with Web Share API support and PNG download + clipboard fallback.
 */
((TM) => {
    'use strict';

    const PLAY_URL = 'https://linzialessandro.github.io/Tabboz_mobile/mobile/';
    const REG_PREFIX = 'HKEY_CURRENT_USER\\Software\\Obscured Truckware\\Tabboz Simulator 32';

    let _modalEl = null;
    let _keydownHandler = null;
    let _currentCanvas = null;
    let _currentStats = null;
    let _currentRank = null;
    let _modalMode = 'patente';
    let _currentEventData = null;

    function clamp(value, min, max) {
        const n = Number(value);
        if (!Number.isFinite(n)) return min;
        return Math.max(min, Math.min(max, n));
    }

    function parseNumberFromText(text) {
        if (typeof text === 'number') {
            return Number.isFinite(text) ? Math.round(text) : 0;
        }
        if (text == null) return 0;
        const raw = String(text).trim();
        if (!raw) return 0;

        const kMatch = raw.match(/(-?\d+(?:[.,]\d+)?)\s*k\b/i);
        if (kMatch) {
            const num = parseFloat(kMatch[1].replace(',', '.'));
            return Number.isFinite(num) ? Math.round(num * 1000) : 0;
        }

        const cleaned = raw.replace(/\./g, '');
        const match = cleaned.match(/-?\d+/);
        if (!match) return 0;
        const parsed = parseInt(match[0], 10);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    function readControlText(root, selector) {
        if (!root || typeof root.querySelector !== 'function') return '';
        const el = root.querySelector(selector);
        if (!el) return '';
        const txt = typeof el.textContent === 'string' ? el.textContent : (el.innerText || '');
        return String(txt || '').trim();
    }

    function readRegistryValue(storage, subKey) {
        if (!storage || typeof storage.getItem !== 'function') return null;
        let raw;
        try {
            raw = storage.getItem(`${REG_PREFIX}\\${subKey}`);
        } catch (e) {
            return null;
        }
        if (raw == null || raw === '') return null;
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                return (Object.prototype.hasOwnProperty.call(parsed, 'value')
                    && (typeof parsed.value === 'string' || typeof parsed.value === 'number'))
                    ? parsed.value
                    : null;
            }
            return (typeof parsed === 'string' || typeof parsed === 'number') ? parsed : null;
        } catch (e) {
            return raw;
        }
    }

    function formatLireFallback(amount) {
        const n = Math.max(0, Math.round(Number(amount) || 0));
        return `${n} L.`;
    }

    function readLiveStats(doc, storage) {
        const d = doc !== undefined ? doc : (typeof document !== 'undefined' ? document : null);
        const st = storage !== undefined ? storage : (typeof localStorage !== 'undefined' ? localStorage : null);
        const dlg = (d && typeof d.querySelector === 'function') ? d.querySelector('.window.dlg-1') : null;

        const domName = readControlText(dlg, '.control102');
        const regNome = readRegistryValue(st, 'Nome');
        const regCognome = readRegistryValue(st, 'Cognome');
        const regFullName = [regNome, regCognome]
            .filter((part) => part != null && String(part).trim() !== '')
            .map((part) => String(part).trim())
            .join(' ');
        const name = domName || regFullName || 'Tabbozzo';

        const domDate = readControlText(dlg, '.control157');
        const regGiorno = readRegistryValue(st, 'Giorno');
        const regMese = readRegistryValue(st, 'Mese');
        let fallbackDate = '';
        if (regGiorno != null && regMese != null && String(regGiorno).trim() !== '' && String(regMese).trim() !== '') {
            fallbackDate = `${regGiorno}/${regMese}`;
        } else if (regGiorno != null && String(regGiorno).trim() !== '') {
            fallbackDate = String(regGiorno).trim();
        }
        const date = domDate || fallbackDate;

        const domSoldi = readControlText(dlg, '.control150') || readControlText(dlg, '.control105');
        let soldiLire;
        let soldiText;
        if (domSoldi) {
            soldiLire = parseNumberFromText(domSoldi);
            soldiText = domSoldi;
        } else {
            const regSoldi = readRegistryValue(st, 'Soldi');
            soldiLire = parseNumberFromText(regSoldi);
            soldiText = formatLireFallback(soldiLire);
        }

        const domFig = readControlText(dlg, '.control151');
        const figosita = domFig ? parseNumberFromText(domFig) : parseNumberFromText(readRegistryValue(st, 'Fama'));

        const domRep = readControlText(dlg, '.control152');
        const reputazione = domRep ? parseNumberFromText(domRep) : parseNumberFromText(readRegistryValue(st, 'Reputazione'));

        const domStudio = readControlText(dlg, '.control153');
        const studio = domStudio ? parseNumberFromText(domStudio) : parseNumberFromText(readRegistryValue(st, 'Studio'));

        const domScooter = readControlText(dlg, '.control156');
        const regScooter = readRegistryValue(st, 'Scooter');
        const scooter = domScooter || (regScooter != null ? String(regScooter).trim() : '') || 'Nessuno';

        const domTipaNome = readControlText(dlg, '.control155');
        const domTipaRapporto = readControlText(dlg, '.control154');
        const regTipaNome = readRegistryValue(st, 'Nometipa');
        const emptyTipaRe = /^(nessuna|niente|0|0\/100|-|—)$/i;

        let tipa;
        if (domTipaNome && !emptyTipaRe.test(domTipaNome)) {
            if (domTipaRapporto && !emptyTipaRe.test(domTipaRapporto) && domTipaRapporto.indexOf(domTipaNome) === -1) {
                tipa = `${domTipaNome} (${domTipaRapporto})`;
            } else {
                tipa = domTipaRapporto || domTipaNome;
            }
        } else if (domTipaRapporto) {
            tipa = domTipaRapporto;
        } else if (regTipaNome != null && String(regTipaNome).trim() !== '') {
            tipa = String(regTipaNome).trim();
        } else {
            tipa = 'Nessuna';
        }

        const hasScooter = Boolean(scooter && !/^(nessuno|niente|a piedi|-|—)$/i.test(scooter.trim()));
        const hasTipa = Boolean(tipa && !emptyTipaRe.test(tipa.trim()));

        // Touch Sigarette key for registry parity if needed by callers inspecting storage reads.
        readRegistryValue(st, 'Sigarette');

        return {
            name,
            date,
            soldiText,
            soldiLire,
            figosita,
            reputazione,
            studio,
            scooter,
            tipa,
            hasScooter,
            hasTipa
        };
    }

    function computeTabbozRank(stats) {
        const s = stats || {};
        const score = clamp(s.figosita, 0, 100)
            + clamp(s.reputazione, 0, 100)
            + Math.min(40, Math.round(clamp(s.studio, 0, 100) * 0.4))
            + (s.hasScooter ? 25 : 0)
            + (s.hasTipa ? 20 : 0)
            + Math.min(30, Math.floor(Math.max(0, s.soldiLire || 0) / 50000));

        if (score < 20) {
            return {
                tier: 1,
                score,
                title: 'Pivello di Viale Faenza',
                badge: '🐣',
                color: '#64748b',
                tagline: 'A piedi, senza tipa e con poche lire in tasca.'
            };
        }
        if (score < 50) {
            return {
                tier: 2,
                score,
                title: 'Tamarro in Rodaggio',
                badge: '🧢',
                color: '#0f766e',
                tagline: 'Qualche giro in Compagnia e gia ti senti un boss.'
            };
        }
        if (score < 90) {
            return {
                tier: 3,
                score,
                title: 'Zarro & Fiero',
                badge: '🕶️',
                color: '#0369a1',
                tagline: 'Scarpe nuove, giubbotto lucido e rispetto al muretto.'
            };
        }
        if (score < 140) {
            return {
                tier: 4,
                score,
                title: 'Re del Muretto',
                badge: '🛵',
                color: '#b45309',
                tagline: 'Scooter che scoppietta e tutta la piazza si gira.'
            };
        }
        if (score < 190) {
            return {
                tier: 5,
                score,
                title: 'Boss della Disco',
                badge: '🪩',
                color: '#9333ea',
                tagline: 'Entrata VIP, figosita a palla e zero problemi.'
            };
        }
        return {
            tier: 6,
            score,
            title: 'Leggenda della Periferia',
            badge: '👑',
            color: '#be123c',
            tagline: 'Obscured Truckware approva. Sei il Tabbozzo Supremo.'
        };
    }

    function computeBadges(stats) {
        const s = stats || {};
        const soldi = Number(s.soldiLire) || 0;
        const fig = Number(s.figosita) || 0;
        const stu = Number(s.studio) || 0;

        const scooterBadge = s.hasScooter ? '🛵 Motorizzato' : '🚶 Appiedato';
        const tipaBadge = s.hasTipa ? '💋 Fidanzato' : '💔 Rimbalzato';
        const soldiBadge = soldi >= 500000 ? '💸 Nababbo' : (soldi <= 10000 ? '🪙 Al Verde' : null);
        const vibeBadge = fig >= 70
            ? '🔥 Figo Vero'
            : (stu >= 70 ? '🎓 Secchione' : (stu < 20 ? '📚 A Rischio' : null));

        return [scooterBadge, tipaBadge, soldiBadge, vibeBadge]
            .filter(Boolean)
            .slice(0, 4);
    }

    function formatDeltaPill(label, delta, isLire) {
        if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) {
            return null;
        }
        const sign = delta > 0 ? '+' : '-';
        const abs = Math.abs(delta);
        if (isLire && abs >= 1000) {
            const k = abs / 1000;
            const formatted = Number.isInteger(k) ? String(k) : String(Math.round(k * 10) / 10);
            return `${sign}${formatted}k ${label}`;
        }
        return `${sign}${Math.round(abs)} ${label}`;
    }

    function sanitizeShortText(value, maxLen, fallback) {
        const fb = fallback !== undefined ? String(fallback) : '';
        if (value == null) return fb;
        const raw = String(value);
        let cleaned = '';
        for (let i = 0; i < raw.length; i++) {
            const code = raw.charCodeAt(i);
            if (code <= 0x1f || code === 0x7f) continue;
            const ch = raw[i];
            if (ch === '<' || ch === '>' || ch === '"' || ch === "'") continue;
            cleaned += ch;
        }
        cleaned = cleaned.replace(/\s+/g, ' ').trim();
        if (typeof maxLen === 'number' && maxLen > 0 && cleaned.length > maxLen) {
            cleaned = cleaned.slice(0, maxLen).trim();
        }
        return cleaned || fb;
    }

    function utf8ToBase64Url(str) {
        const input = String(str);
        let b64;
        if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
            const bytes = new TextEncoder().encode(input);
            let binary = '';
            for (let i = 0; i < bytes.length; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            b64 = btoa(binary);
        } else if (typeof Buffer !== 'undefined') {
            b64 = Buffer.from(input, 'utf8').toString('base64');
        } else {
            b64 = btoa(unescape(encodeURIComponent(input)));
        }
        return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    }

    function base64UrlToUtf8(b64) {
        let padded = String(b64).replace(/-/g, '+').replace(/_/g, '/');
        const mod = padded.length % 4;
        if (mod === 1) {
            throw new Error('Invalid base64url length');
        }
        if (mod === 2) padded += '==';
        else if (mod === 3) padded += '=';

        if (typeof TextDecoder !== 'undefined' && typeof atob === 'function') {
            const binary = atob(padded);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        }
        if (typeof Buffer !== 'undefined') {
            return Buffer.from(padded, 'base64').toString('utf8');
        }
        return decodeURIComponent(escape(atob(padded)));
    }

    function encodeSfida(stats) {
        const s = stats || {};
        const rank = computeTabbozRank(s);
        const payload = {
            n: sanitizeShortText(s.name, 24, 'Tabbozzo'),
            r: sanitizeShortText(rank.title, 40, 'Pivello di Viale Faenza'),
            s: clamp(Math.round(rank.score || 0), 0, 1000),
            l: clamp(Math.round(s.soldiLire || 0), -1000000000, 1000000000),
            f: clamp(Math.round(s.figosita || 0), 0, 1000),
            p: clamp(Math.round(s.reputazione || 0), 0, 1000),
            u: clamp(Math.round(s.studio || 0), 0, 1000)
        };
        return utf8ToBase64Url(JSON.stringify(payload));
    }

    function decodeSfida(token) {
        if (typeof token !== 'string' || token.length === 0 || token.length > 600) {
            return null;
        }
        if (!/^[A-Za-z0-9_-]+$/.test(token)) {
            return null;
        }
        let parsed;
        try {
            const json = base64UrlToUtf8(token);
            parsed = JSON.parse(json);
        } catch (e) {
            return null;
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return null;
        }
        const numericKeys = ['s', 'l', 'f', 'p', 'u'];
        for (let i = 0; i < numericKeys.length; i++) {
            const val = parsed[numericKeys[i]];
            if (typeof val !== 'number' || !Number.isFinite(val)) {
                return null;
            }
        }
        return {
            n: sanitizeShortText(parsed.n, 24, 'Tabbozzo'),
            r: sanitizeShortText(parsed.r, 40, 'Tabbozzo'),
            s: clamp(Math.round(parsed.s), 0, 1000),
            l: clamp(Math.round(parsed.l), -1000000000, 1000000000),
            f: clamp(Math.round(parsed.f), 0, 1000),
            p: clamp(Math.round(parsed.p), 0, 1000),
            u: clamp(Math.round(parsed.u), 0, 1000)
        };
    }

    function buildSfidaUrl(stats) {
        return `${PLAY_URL}?sfida=${encodeSfida(stats)}`;
    }

    function buildSfidaShareText(stats, rank) {
        const s = stats || {};
        const r = rank || computeTabbozRank(s);
        const name = sanitizeShortText(s.name, 24, 'Tabbozzo');
        const title = sanitizeShortText(r.title, 40, 'Pivello di Viale Faenza');
        const score = clamp(Math.round(r.score || 0), 0, 1000);
        const url = buildSfidaUrl(s);
        return [
            '⚔️ SFIDA TABBOZ MOBILE',
            `${name} ti sfida! ${r.badge || '🔥'} ${title} (${score} pt)`,
            `Riesci a battermi su Tabboz Simulator? ${url}`
        ].join('\n');
    }

    function buildEventShareText(eventData, stats) {
        const ev = eventData || {};
        const s = stats || {};
        const title = sanitizeShortText(ev.title, 80, 'Disastro del Giorno');
        const msg = sanitizeShortText(ev.message, 160, 'Cronaca straordinaria da Milano \'97!');
        const name = sanitizeShortText(s.name, 24, 'Tabbozzo');
        return [
            "📰 CRONACA DI MILANO '97 — DISASTRO DEL GIORNO",
            `${title} (${name})`,
            msg,
            `Gioca gratis dal telefono: ${PLAY_URL}`
        ].join('\n');
    }

    function buildShareText(stats, rank) {
        const s = stats || {};
        const r = rank || computeTabbozRank(s);
        const name = s.name || 'Tabbozzo';
        const soldi = s.soldiText || formatLireFallback(s.soldiLire);
        return [
            '🪪 PATENTE DEL TABBOZZO',
            `${name} — ${r.badge} ${r.title}`,
            `💰 ${soldi} | ⭐ Fig ${s.figosita || 0} | 👑 Rep ${s.reputazione || 0} | 🎓 Studio ${s.studio || 0}`,
            `Gioca gratis dal telefono: ${PLAY_URL}`
        ].join('\n');
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + w - radius, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
        ctx.lineTo(x + w, y + h - radius);
        ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        ctx.lineTo(x + radius, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
        const words = String(text || '').split(/\s+/).filter(Boolean);
        let line = '';
        let cursorY = y;
        let linesDrawn = 0;

        for (let i = 0; i < words.length; i++) {
            const testLine = line ? `${line} ${words[i]}` : words[i];
            if (ctx.measureText(testLine).width > maxWidth && line) {
                linesDrawn += 1;
                if (maxLines && linesDrawn >= maxLines) {
                    ctx.fillText(`${line}...`, x, cursorY);
                    return cursorY + lineHeight;
                }
                ctx.fillText(line, x, cursorY);
                line = words[i];
                cursorY += lineHeight;
            } else {
                line = testLine;
            }
        }
        if (line) {
            ctx.fillText(line, x, cursorY);
            cursorY += lineHeight;
        }
        return cursorY;
    }

    function drawProgressBar(ctx, x, y, width, height, label, value, color) {
        const clamped = clamp(value, 0, 100);

        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 24px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(label, x, y);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#374151';
        ctx.fillText(`${Math.round(clamped)}/100`, x + width, y);

        const barY = y + 12;
        ctx.fillStyle = '#dcd4be';
        roundRectPath(ctx, x, barY, width, height, 8);
        ctx.fill();

        ctx.strokeStyle = '#9ca3af';
        ctx.lineWidth = 2;
        roundRectPath(ctx, x, barY, width, height, 8);
        ctx.stroke();

        const fillW = Math.round(((width - 6) * clamped) / 100);
        if (fillW > 0) {
            ctx.fillStyle = color;
            roundRectPath(ctx, x + 3, barY + 3, Math.max(10, fillW), height - 6, 6);
            ctx.fill();
        }
    }

    function renderPatenteCanvas(canvas, stats, avatarCanvas) {
        if (!canvas) return;
        canvas.width = 900;
        canvas.height = 1400;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const s = stats || {};
        const rank = computeTabbozRank(s);
        const badges = computeBadges(s);

        // 1. Deep Win95 teal outer background with subtle retro grid
        const bgGrad = ctx.createLinearGradient(0, 0, 900, 1400);
        bgGrad.addColorStop(0, '#005757');
        bgGrad.addColorStop(1, '#007a7a');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, 900, 1400);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= 900; gx += 36) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, 1400);
            ctx.stroke();
        }
        for (let gy = 0; gy <= 1400; gy += 36) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(900, gy);
            ctx.stroke();
        }

        // 2. Main rounded vintage cream card
        const cardX = 40;
        const cardY = 44;
        const cardW = 820;
        const cardH = 1312;

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
        cardGrad.addColorStop(0, '#f8f3e6');
        cardGrad.addColorStop(1, '#ece2cb');
        ctx.fillStyle = cardGrad;
        roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#c4b79b';
        ctx.lineWidth = 4;
        roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
        ctx.stroke();

        // 3. Win95 blue header bar
        ctx.save();
        roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
        ctx.clip();

        const headerGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
        headerGrad.addColorStop(0, '#000080');
        headerGrad.addColorStop(1, '#1084d0');
        ctx.fillStyle = headerGrad;
        ctx.fillRect(cardX, cardY, cardW, 92);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 25px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('REPUBBLICA DEI TABBOZZI — PATENTE UFFICIALE', cardX + cardW / 2, cardY + 46);

        // Footer strip inside card bottom
        const footerH = 104;
        const footerY = cardY + cardH - footerH;
        ctx.fillStyle = '#000080';
        ctx.fillRect(cardX, footerY, cardW, footerH);

        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 24px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GIOCA GRATIS DAL TELEFONO', cardX + cardW / 2, footerY + 38);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '20px "Courier New", monospace';
        ctx.fillText('linzialessandro.github.io/Tabboz_mobile/mobile/', cardX + cardW / 2, footerY + 74);

        ctx.restore();

        // 4. Portrait on left
        const photoX = cardX + 36;
        const photoY = cardY + 124;
        const photoW = 240;
        const photoH = 300;

        ctx.fillStyle = '#dcd4be';
        roundRectPath(ctx, photoX, photoY, photoW, photoH, 12);
        ctx.fill();
        ctx.strokeStyle = '#8b7e66';
        ctx.lineWidth = 4;
        roundRectPath(ctx, photoX, photoY, photoW, photoH, 12);
        ctx.stroke();

        if (avatarCanvas && avatarCanvas.width > 0 && avatarCanvas.height > 0) {
            ctx.save();
            roundRectPath(ctx, photoX + 6, photoY + 6, photoW - 12, photoH - 12, 8);
            ctx.clip();
            ctx.fillStyle = '#c0c0c0';
            ctx.fillRect(photoX + 6, photoY + 6, photoW - 12, photoH - 12);
            ctx.imageSmoothingEnabled = false;
            const scale = Math.min((photoW - 12) / avatarCanvas.width, (photoH - 12) / avatarCanvas.height);
            const dw = Math.round(avatarCanvas.width * scale);
            const dh = Math.round(avatarCanvas.height * scale);
            const dx = photoX + 6 + Math.floor((photoW - 12 - dw) / 2);
            const dy = photoY + 6 + Math.floor((photoH - 12 - dh) / 2);
            ctx.drawImage(avatarCanvas, dx, dy, dw, dh);
            ctx.restore();
        } else {
            ctx.fillStyle = '#6b7280';
            ctx.font = 'bold 72px "Segoe UI", Tahoma, Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🪪', photoX + photoW / 2, photoY + photoH / 2 - 20);
            ctx.font = 'bold 20px "Courier New", monospace';
            ctx.fillText('FOTO TESSERA', photoX + photoW / 2, photoY + photoH / 2 + 48);
        }

        // 5. Identity block on right
        const infoX = photoX + photoW + 30;
        const infoW = cardX + cardW - infoX - 36;

        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#6b7280';
        ctx.font = 'bold 18px "Courier New", monospace';
        ctx.fillText('INTESTATARIO', infoX, photoY + 24);

        ctx.fillStyle = '#111827';
        ctx.font = 'bold 38px "Segoe UI", Tahoma, Arial, sans-serif';
        const afterNameY = drawWrappedText(ctx, s.name || 'Tabbozzo', infoX, photoY + 66, infoW, 44, 2);

        if (s.date) {
            ctx.fillStyle = '#4b5563';
            ctx.font = '22px "Courier New", monospace';
            ctx.fillText(`📅 ${s.date}`, infoX, afterNameY + 4);
        }

        // Colored Grado Tabbozzo pill
        const pillY = afterNameY + (s.date ? 26 : 10);
        const pillText = `${rank.badge} ${rank.title}`;
        ctx.font = 'bold 23px "Segoe UI", Tahoma, Arial, sans-serif';
        const pillTextW = ctx.measureText(pillText).width;
        const pillW = Math.min(infoW, pillTextW + 36);
        const pillH = 48;

        ctx.fillStyle = rank.color;
        roundRectPath(ctx, infoX, pillY, pillW, pillH, 24);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(pillText, infoX + 18, pillY + pillH / 2 + 1, pillW - 36);

        // Wrapped tagline
        ctx.fillStyle = '#374151';
        ctx.font = 'italic 22px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textBaseline = 'alphabetic';
        drawWrappedText(ctx, rank.tagline, infoX, pillY + pillH + 34, infoW, 30, 3);

        // 6. Tilted red rubber stamp ("OMOLOGATO '97")
        ctx.save();
        ctx.translate(cardX + cardW - 142, cardY + 148);
        ctx.rotate(-0.19);
        ctx.strokeStyle = 'rgba(185, 28, 28, 0.78)';
        ctx.lineWidth = 4;
        roundRectPath(ctx, -110, -28, 220, 56, 8);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        roundRectPath(ctx, -104, -22, 208, 44, 5);
        ctx.stroke();
        ctx.fillStyle = 'rgba(185, 28, 28, 0.82)';
        ctx.font = 'bold 21px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("OMOLOGATO '97", 0, 1);
        ctx.restore();

        // 7. Warm gold Soldi banner
        const soldiY = photoY + photoH + 34;
        const innerX = cardX + 36;
        const innerW = cardW - 72;
        const soldiH = 92;

        const goldGrad = ctx.createLinearGradient(innerX, soldiY, innerX + innerW, soldiY + soldiH);
        goldGrad.addColorStop(0, '#fef3c7');
        goldGrad.addColorStop(1, '#fde68a');
        ctx.fillStyle = goldGrad;
        roundRectPath(ctx, innerX, soldiY, innerW, soldiH, 16);
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        roundRectPath(ctx, innerX, soldiY, innerW, soldiH, 16);
        ctx.stroke();

        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 22px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('💰 PATRIMONIO IN LIRE', innerX + 24, soldiY + soldiH / 2);

        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 38px "Courier New", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(s.soldiText || formatLireFallback(s.soldiLire), innerX + innerW - 24, soldiY + soldiH / 2);

        // 8. Three horizontal retro progress bars
        const barsStartY = soldiY + soldiH + 54;
        drawProgressBar(ctx, innerX, barsStartY, innerW, 28, '⭐ Figosità', s.figosita, '#d97706');
        drawProgressBar(ctx, innerX, barsStartY + 86, innerW, 28, '👑 Reputazione', s.reputazione, '#7c3aed');
        drawProgressBar(ctx, innerX, barsStartY + 172, innerW, 28, '🎓 Studio', s.studio, '#0284c7');

        // 9. Scooter & Tipa info boxes
        const boxesY = barsStartY + 244;
        const boxGap = 24;
        const boxW = Math.floor((innerW - boxGap) / 2);
        const boxH = 112;

        const infoBoxes = [
            { label: '🛵 SCOOTER', value: s.scooter || 'Nessuno', x: innerX },
            { label: '💋 TIPA', value: s.tipa || 'Nessuna', x: innerX + boxW + boxGap }
        ];
        infoBoxes.forEach((box) => {
            ctx.fillStyle = '#fdfaf2';
            roundRectPath(ctx, box.x, boxesY, boxW, boxH, 14);
            ctx.fill();
            ctx.strokeStyle = '#c4b79b';
            ctx.lineWidth = 2.5;
            roundRectPath(ctx, box.x, boxesY, boxW, boxH, 14);
            ctx.stroke();

            ctx.fillStyle = '#6b7280';
            ctx.font = 'bold 19px "Courier New", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            ctx.fillText(box.label, box.x + 20, boxesY + 36);

            ctx.fillStyle = '#111827';
            ctx.font = 'bold 26px "Segoe UI", Tahoma, Arial, sans-serif';
            ctx.fillText(box.value, box.x + 20, boxesY + 80, boxW - 40);
        });

        // 10. Up to 4 rounded status badge pills
        const badgesY = boxesY + boxH + 34;
        const badgeGap = 14;
        const badgeH = 48;
        ctx.font = 'bold 21px "Segoe UI", Tahoma, Arial, sans-serif';
        let bx = innerX;
        let by = badgesY;
        badges.forEach((badgeText) => {
            const tw = ctx.measureText(badgeText).width;
            const bw = Math.min(innerW, tw + 34);
            if (bx + bw > innerX + innerW && bx > innerX) {
                bx = innerX;
                by += badgeH + 12;
            }
            ctx.fillStyle = '#1f2937';
            roundRectPath(ctx, bx, by, bw, badgeH, 24);
            ctx.fill();
            ctx.fillStyle = '#f9fafb';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, bx + 17, by + badgeH / 2 + 1, bw - 34);
            bx += bw + badgeGap;
        });
    }

    function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
        const limit = typeof maxLines === 'number' && maxLines > 0 ? maxLines : Infinity;
        const paragraphs = String(text || '').split(/\r?\n/);
        const lines = [];
        let truncated = false;

        for (let p = 0; p < paragraphs.length; p++) {
            const words = paragraphs[p].trim().split(/\s+/).filter(Boolean);
            if (words.length === 0) continue;
            let current = '';
            for (let i = 0; i < words.length; i++) {
                const word = words[i];
                const candidate = current ? `${current} ${word}` : word;
                if (current && ctx.measureText(candidate).width > maxWidth) {
                    lines.push(current);
                    if (lines.length >= limit) {
                        truncated = true;
                        break;
                    }
                    current = word;
                } else {
                    current = candidate;
                }
            }
            if (truncated) break;
            if (current) {
                lines.push(current);
                if (lines.length >= limit) {
                    if (p < paragraphs.length - 1) truncated = true;
                    break;
                }
            }
        }

        if (truncated && lines.length > 0) {
            let last = lines[lines.length - 1];
            while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
                last = last.slice(0, -1).trimEnd();
            }
            lines[lines.length - 1] = `${last}…`;
        }
        return lines;
    }

    function renderEventCardCanvas(canvas, eventData, stats) {
        if (!canvas) return canvas;
        canvas.width = 900;
        canvas.height = 1100;

        const ctx = canvas.getContext('2d');
        if (!ctx) return canvas;

        const ev = eventData || {};
        const s = stats || {};

        // 1. Dark slate/newspaper outer frame
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, 900, 1100);

        // 2. Cream inner sheet
        const sheetX = 32;
        const sheetY = 32;
        const sheetW = 836;
        const sheetH = 1036;

        ctx.fillStyle = '#fefce8';
        roundRectPath(ctx, sheetX, sheetY, sheetW, sheetH, 18);
        ctx.fill();
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 3;
        roundRectPath(ctx, sheetX, sheetY, sheetW, sheetH, 18);
        ctx.stroke();

        // 3. Bold red header band & dark retro footer clipped to sheet
        const headerH = 128;
        const footerH = 148;
        const footerY = sheetY + sheetH - footerH;

        ctx.save();
        roundRectPath(ctx, sheetX, sheetY, sheetW, sheetH, 18);
        ctx.clip();

        const headerGrad = ctx.createLinearGradient(sheetX, sheetY, sheetX + sheetW, sheetY + headerH);
        headerGrad.addColorStop(0, '#b91c1c');
        headerGrad.addColorStop(1, '#dc2626');
        ctx.fillStyle = headerGrad;
        ctx.fillRect(sheetX, sheetY, sheetW, headerH);

        ctx.fillStyle = '#fde047';
        ctx.fillRect(sheetX, sheetY + headerH - 6, sheetW, 6);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 42px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("📰 CRONACA DI MILANO '97", sheetX + sheetW / 2, sheetY + 52);

        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 20px "Courier New", monospace';
        ctx.fillText('DISASTRO DEL GIORNO · EDIZIONE STRAORDINARIA', sheetX + sheetW / 2, sheetY + 98);

        // Dark retro footer bar
        ctx.fillStyle = '#111827';
        ctx.fillRect(sheetX, footerY, sheetW, footerH);

        const padX = sheetX + 32;
        const contentW = sheetW - 64;

        ctx.fillStyle = '#f9fafb';
        ctx.font = 'bold 22px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`👤 ${s.name || 'Tabbozzo'}`, padX, footerY + 38);

        if (s.date) {
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 20px "Courier New", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`📅 ${s.date}`, sheetX + sheetW - 32, footerY + 38);
        }

        // Stat chips (Soldi, Rep, Fig)
        const chips = [
            `💰 ${s.soldiText || formatLireFallback(s.soldiLire)}`,
            `👑 Rep ${Math.round(Number(s.reputazione) || 0)}`,
            `⭐ Fig ${Math.round(Number(s.figosita) || 0)}`
        ];
        const chipGap = 14;
        const chipH = 38;
        const chipY = footerY + 56;
        const chipW = Math.floor((contentW - chipGap * (chips.length - 1)) / chips.length);
        ctx.font = 'bold 19px "Courier New", monospace';
        chips.forEach((chipText, idx) => {
            const cx = padX + idx * (chipW + chipGap);
            ctx.fillStyle = '#1f2937';
            roundRectPath(ctx, cx, chipY, chipW, chipH, 10);
            ctx.fill();
            ctx.strokeStyle = '#374151';
            ctx.lineWidth = 2;
            roundRectPath(ctx, cx, chipY, chipW, chipH, 10);
            ctx.stroke();

            ctx.fillStyle = '#f9fafb';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(chipText, cx + chipW / 2, chipY + chipH / 2 + 1, chipW - 16);
        });

        ctx.fillStyle = '#94a3b8';
        ctx.font = '18px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('linzialessandro.github.io/Tabboz_mobile/mobile/', sheetX + sheetW / 2, footerY + 122);

        ctx.restore();

        // 4. Optional location pill badge below header
        let cursorY = sheetY + headerH + 20;
        const locationText = ev.location ? String(ev.location).trim() : '';
        if (locationText) {
            const locLabel = `📍 ${locationText}`;
            ctx.font = 'bold 20px "Courier New", monospace';
            const locW = Math.min(contentW, ctx.measureText(locLabel).width + 38);
            const locH = 38;
            const locX = sheetX + (sheetW - locW) / 2;

            ctx.fillStyle = '#111827';
            roundRectPath(ctx, locX, cursorY, locW, locH, 19);
            ctx.fill();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.5;
            roundRectPath(ctx, locX, cursorY, locW, locH, 19);
            ctx.stroke();

            ctx.fillStyle = '#fde047';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(locLabel, locX + locW / 2, cursorY + locH / 2 + 1, locW - 24);

            cursorY += locH + 18;
        }

        // 5. Optional pixel-art event image centered in a framed box
        const imgEl = ev.imgEl;
        const imgW = imgEl ? (imgEl.naturalWidth || imgEl.width || 0) : 0;
        const imgH = imgEl ? (imgEl.naturalHeight || imgEl.height || 0) : 0;
        if (imgEl && imgW > 0 && imgH > 0) {
            const maxImgW = 640;
            const maxImgH = 300;
            const scale = Math.min(maxImgW / imgW, maxImgH / imgH);
            const drawW = Math.max(1, Math.round(imgW * scale));
            const drawH = Math.max(1, Math.round(imgH * scale));
            const framePad = 10;
            const frameW = Math.min(maxImgW + framePad * 2, Math.max(drawW + framePad * 2, 180));
            const frameH = drawH + framePad * 2;
            const frameX = Math.floor(sheetX + (sheetW - frameW) / 2);
            const frameY = cursorY;

            ctx.fillStyle = '#1f2937';
            roundRectPath(ctx, frameX, frameY, frameW, frameH, 12);
            ctx.fill();
            ctx.strokeStyle = '#991b1b';
            ctx.lineWidth = 3;
            roundRectPath(ctx, frameX, frameY, frameW, frameH, 12);
            ctx.stroke();

            ctx.save();
            ctx.imageSmoothingEnabled = false;
            const drawX = Math.floor(frameX + (frameW - drawW) / 2);
            const drawY = Math.floor(frameY + (frameH - drawH) / 2);
            ctx.drawImage(imgEl, drawX, drawY, drawW, drawH);
            ctx.restore();

            cursorY = frameY + frameH + 22;
        }

        // 6. Newspaper article box with title & message
        const articleX = padX;
        const articleW = contentW;
        const articleY = cursorY;
        const articleH = Math.max(180, footerY - articleY - 22);

        ctx.fillStyle = '#ffffff';
        roundRectPath(ctx, articleX, articleY, articleW, articleH, 14);
        ctx.fill();
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, articleX, articleY, articleW, articleH, 14);
        ctx.stroke();

        const textPadX = 28;
        const textMaxW = articleW - textPadX * 2;
        let textY = articleY + 46;

        const headline = (ev.title && String(ev.title).trim()) || 'DISASTRO DEL GIORNO';
        ctx.fillStyle = '#991b1b';
        ctx.font = 'bold 32px "Segoe UI", Tahoma, Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const titleLines = wrapCanvasLines(ctx, headline, textMaxW, 2);
        titleLines.forEach((line) => {
            ctx.fillText(line, articleX + textPadX, textY);
            textY += 40;
        });

        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(articleX + textPadX, textY - 20);
        ctx.lineTo(articleX + articleW - textPadX, textY - 20);
        ctx.stroke();

        textY += 16;
        const bodyText = (ev.message && String(ev.message).trim()) || 'Nessun dettaglio disponibile.';
        ctx.fillStyle = '#1f2937';
        ctx.font = '26px "Segoe UI", Tahoma, Arial, sans-serif';
        const bodyLines = wrapCanvasLines(ctx, bodyText, textMaxW, 6);
        bodyLines.forEach((line) => {
            if (textY <= articleY + articleH - 18) {
                ctx.fillText(line, articleX + textPadX, textY);
                textY += 34;
            }
        });

        return canvas;
    }

    function setToast(message) {
        if (!_modalEl) return;
        const toast = _modalEl.querySelector('.patente-toast');
        if (toast) toast.textContent = message || '';
    }

    function showToast(message) {
        setToast(message);
    }

    function canvasToPngBlob(canvas) {
        return new Promise((resolve) => {
            if (!canvas || typeof canvas.toBlob !== 'function') {
                resolve(null);
                return;
            }
            try {
                canvas.toBlob((blob) => resolve(blob || null), 'image/png');
            } catch (e) {
                resolve(null);
            }
        });
    }

    function downloadCurrentCard() {
        if (!_currentCanvas || typeof document === 'undefined') return false;
        const filename = _modalMode === 'event' ? 'disastro-tabboz.png' : 'patente-tabbozzo.png';
        try {
            const url = _currentCanvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            showToast('PNG salvato!');
            return true;
        } catch (e) {
            showToast('Impossibile salvare il PNG.');
            return false;
        }
    }

    async function shareCurrentSfida() {
        const stats = _currentStats || readLiveStats(
            typeof document !== 'undefined' ? document : null,
            typeof localStorage !== 'undefined' ? localStorage : null
        );
        const rank = _currentRank || computeTabbozRank(stats);
        const url = buildSfidaUrl(stats);
        const text = buildSfidaShareText(stats, rank);
        const nav = typeof navigator !== 'undefined' ? navigator : null;

        if (nav && typeof nav.share === 'function') {
            try {
                await nav.share({ title: 'Sfida Tabboz Mobile', text, url });
                showToast('Sfida condivisa!');
                return true;
            } catch (err) {
                if (err && err.name === 'AbortError') return false;
            }
        }

        if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
            try {
                await nav.clipboard.writeText(text);
                showToast('Link sfida copiato!');
                return true;
            } catch (e) {}
        }
        showToast('Impossibile condividere la sfida.');
        return false;
    }

    async function shareCurrentCard() {
        if (!_currentCanvas) return;
        const isEvent = _modalMode === 'event';
        const filename = isEvent ? 'disastro-tabboz.png' : 'patente-tabbozzo.png';
        const title = isEvent ? 'Disastro del Giorno — Tabboz Simulator' : 'Patente del Tabbozzo';
        const text = isEvent
            ? buildEventShareText(_currentEventData, _currentStats)
            : buildShareText(_currentStats, _currentRank);
        const url = PLAY_URL;

        const blob = await canvasToPngBlob(_currentCanvas);
        const nav = typeof navigator !== 'undefined' ? navigator : null;

        if (nav && typeof nav.share === 'function') {
            try {
                if (blob && typeof File !== 'undefined' && typeof nav.canShare === 'function') {
                    const file = new File([blob], filename, { type: 'image/png' });
                    if (nav.canShare({ files: [file] })) {
                        await nav.share({ files: [file], title, text, url });
                        showToast(isEvent ? 'Disastro condiviso!' : 'Patente condivisa!');
                        return;
                    }
                }
                await nav.share({ title, text, url });
                showToast(isEvent ? 'Disastro condiviso!' : 'Patente condivisa!');
                return;
            } catch (err) {
                if (err && err.name === 'AbortError') return;
            }
        }

        downloadCurrentCard();
        if (nav && nav.clipboard && typeof nav.clipboard.writeText === 'function') {
            try {
                await nav.clipboard.writeText(text);
                showToast('PNG salvato e link copiato!');
                return;
            } catch (e) {
                // Clipboard blocked; PNG download already completed.
            }
        }
        showToast('PNG salvato!');
    }

    function isOpen() {
        return Boolean(_modalEl && _modalEl.parentNode);
    }

    function closeModal() {
        if (_keydownHandler && typeof document !== 'undefined') {
            document.removeEventListener('keydown', _keydownHandler);
            _keydownHandler = null;
        }
        if (_modalEl && _modalEl.parentNode) {
            _modalEl.remove();
        }
        _modalEl = null;
        _currentCanvas = null;
        _currentStats = null;
        _currentRank = null;
        _modalMode = 'patente';
        _currentEventData = null;
    }

    function openModal() {
        if (typeof document === 'undefined') return null;
        closeModal();

        if (TM.sfx && typeof TM.sfx.playFanfare === 'function') {
            TM.sfx.playFanfare();
        }

        const stats = readLiveStats(document, typeof localStorage !== 'undefined' ? localStorage : null);
        const rank = computeTabbozRank(stats);
        const avatarCanvas = document.querySelector('.window.dlg-1 canvas');

        const backdrop = document.createElement('div');
        backdrop.id = 'patente-modal';
        backdrop.className = 'patente-modal-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        backdrop.setAttribute('aria-label', 'Patente del Tabbozzo');

        const win = document.createElement('div');
        win.className = 'window patente-modal-window';

        const titleBar = document.createElement('div');
        titleBar.className = 'title-bar';

        const titleText = document.createElement('div');
        titleText.className = 'title-bar-text';
        titleText.textContent = '🪪 Patente del Tabbozzo';

        const titleControls = document.createElement('div');
        titleControls.className = 'title-bar-controls';
        const closeX = document.createElement('button');
        closeX.type = 'button';
        closeX.className = 'close-btn';
        closeX.setAttribute('aria-label', 'Chiudi');
        closeX.textContent = '✕';
        closeX.addEventListener('click', closeModal);
        titleControls.appendChild(closeX);

        titleBar.appendChild(titleText);
        titleBar.appendChild(titleControls);

        const body = document.createElement('div');
        body.className = 'window-body';

        const canvas = document.createElement('canvas');
        canvas.className = 'patente-preview-canvas';
        renderPatenteCanvas(canvas, stats, avatarCanvas);

        const toast = document.createElement('div');
        toast.className = 'patente-toast';
        toast.setAttribute('aria-live', 'polite');

        const actions = document.createElement('div');
        actions.className = 'patente-actions';

        const btnShare = document.createElement('button');
        btnShare.type = 'button';
        btnShare.className = 'mobile-btn primary';
        btnShare.textContent = '📤 Condividi';
        btnShare.addEventListener('click', () => {
            shareCurrentCard();
        });

        const btnSfida = document.createElement('button');
        btnSfida.type = 'button';
        btnSfida.className = 'mobile-btn sfida-btn patente-sfida-btn';
        btnSfida.textContent = '⚔️ Sfida un amico';
        btnSfida.addEventListener('click', () => {
            shareCurrentSfida();
        });

        const btnDownload = document.createElement('button');
        btnDownload.type = 'button';
        btnDownload.className = 'mobile-btn secondary';
        btnDownload.textContent = '⬇️ Salva PNG';
        btnDownload.addEventListener('click', () => {
            downloadCurrentCard();
        });

        const btnClose = document.createElement('button');
        btnClose.type = 'button';
        btnClose.className = 'mobile-btn secondary';
        btnClose.textContent = 'Chiudi';
        btnClose.addEventListener('click', closeModal);

        actions.appendChild(btnShare);
        actions.appendChild(btnSfida);
        actions.appendChild(btnDownload);
        actions.appendChild(btnClose);

        body.appendChild(canvas);
        body.appendChild(toast);
        body.appendChild(actions);

        win.appendChild(titleBar);
        win.appendChild(body);
        backdrop.appendChild(win);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) closeModal();
        });

        _keydownHandler = (e) => {
            if (e.key === 'Escape' || e.keyCode === 27) {
                e.preventDefault();
                e.stopPropagation();
                closeModal();
            }
        };
        document.addEventListener('keydown', _keydownHandler);

        const mountPoint = document.getElementById('tm-overlays') || document.body;
        mountPoint.appendChild(backdrop);

        _modalEl = backdrop;
        _currentCanvas = canvas;
        _currentStats = stats;
        _currentRank = rank;
        _modalMode = 'patente';
        _currentEventData = null;

        return backdrop;
    }

    function openEventShareModal(eventData) {
        if (typeof document === 'undefined') return null;
        closeModal();

        let storage = null;
        try {
            storage = typeof window !== 'undefined' ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        } catch (e) {}
        const stats = readLiveStats(document, storage);
        const rank = computeTabbozRank(stats);

        const backdrop = document.createElement('div');
        backdrop.id = 'event-share-modal';
        backdrop.className = 'patente-modal-backdrop';
        backdrop.setAttribute('role', 'dialog');
        backdrop.setAttribute('aria-modal', 'true');
        backdrop.setAttribute('aria-label', 'Disastro del Giorno');

        const win = document.createElement('div');
        win.className = 'window patente-modal-window';

        const titleBar = document.createElement('div');
        titleBar.className = 'title-bar';

        const titleText = document.createElement('div');
        titleText.className = 'title-bar-text';
        titleText.textContent = '📰 Disastro del Giorno';

        const titleControls = document.createElement('div');
        titleControls.className = 'title-bar-controls';
        const closeX = document.createElement('button');
        closeX.type = 'button';
        closeX.className = 'close-btn';
        closeX.setAttribute('aria-label', 'Chiudi');
        closeX.textContent = '✕';
        closeX.addEventListener('click', closeModal);
        titleControls.appendChild(closeX);

        titleBar.appendChild(titleText);
        titleBar.appendChild(titleControls);

        const body = document.createElement('div');
        body.className = 'window-body';

        const canvas = document.createElement('canvas');
        canvas.className = 'patente-preview-canvas event-preview-canvas';
        renderEventCardCanvas(canvas, eventData, stats);

        const toast = document.createElement('div');
        toast.className = 'patente-toast';
        toast.setAttribute('aria-live', 'polite');

        const actions = document.createElement('div');
        actions.className = 'patente-actions';

        const btnShare = document.createElement('button');
        btnShare.type = 'button';
        btnShare.className = 'mobile-btn primary';
        btnShare.textContent = '📤 Condividi';
        btnShare.addEventListener('click', () => {
            shareCurrentCard();
        });

        const btnDownload = document.createElement('button');
        btnDownload.type = 'button';
        btnDownload.className = 'mobile-btn secondary';
        btnDownload.textContent = '⬇️ Salva PNG';
        btnDownload.addEventListener('click', () => {
            downloadCurrentCard();
        });

        const btnClose = document.createElement('button');
        btnClose.type = 'button';
        btnClose.className = 'mobile-btn secondary';
        btnClose.textContent = 'Chiudi';
        btnClose.addEventListener('click', closeModal);

        actions.appendChild(btnShare);
        actions.appendChild(btnDownload);
        actions.appendChild(btnClose);

        body.appendChild(canvas);
        body.appendChild(toast);
        body.appendChild(actions);

        win.appendChild(titleBar);
        win.appendChild(body);
        backdrop.appendChild(win);

        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) closeModal();
        });

        _keydownHandler = (e) => {
            if (e.key === 'Escape' || e.keyCode === 27) {
                e.preventDefault();
                e.stopPropagation();
                closeModal();
            }
        };
        document.addEventListener('keydown', _keydownHandler);

        const mountPoint = document.getElementById('tm-overlays') || document.body;
        mountPoint.appendChild(backdrop);

        _modalEl = backdrop;
        _currentCanvas = canvas;
        _currentStats = stats;
        _currentRank = rank;
        _modalMode = 'event';
        _currentEventData = eventData || null;

        return backdrop;
    }

    const api = {
        PLAY_URL,
        REG_PREFIX,
        parseNumberFromText,
        readLiveStats,
        computeTabbozRank,
        computeBadges,
        formatDeltaPill,
        buildShareText,
        encodeSfida,
        decodeSfida,
        buildSfidaUrl,
        buildSfidaShareText,
        shareCurrentSfida,
        renderPatenteCanvas,
        renderEventCardCanvas,
        openModal,
        openEventShareModal,
        closeModal,
        isOpen,
        shareCurrentCard,
        downloadCurrentCard
    };

    TM.shareCard = api;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? (window.TabbozMobile = window.TabbozMobile || {}) : (global.TabbozMobile = global.TabbozMobile || {}));
