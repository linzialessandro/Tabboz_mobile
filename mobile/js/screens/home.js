/**
 * Tabboz Mobile screen transformers — home (dashboard, about, splash, exit)
 *
 * Keep original .controlN / .dlg_item nodes. Register IDs at the bottom;
 * do not add routing in win32-bridge.js.
 */
((TM) => {
    'use strict';

    const ui = TM.ui;
    const resetElement = ui.resetElement;
    const attachButtonHandler = ui.attachButtonHandler;
    const getButtonOk = ui.getButtonOk;
    const getButtonCancel = ui.getButtonCancel;
    const RESOURCE_BASE = TM.RESOURCE_BASE;
    const WM_COMMAND = TM.WM.COMMAND;
    const stopWaiting = () => ui.stopWaiting();
    const postCommand = ui.postCommand;
    const markBound = ui.markBound;
    const bindSelect = ui.bindSelect;
    const sanitizeItalianText = ui.sanitizeItalianText;

    function transformDashboard(win, hWnd) {
        const body = win.querySelector('.window-body') || win.querySelector('[class*="window-body"]');
        if (!body) return;

        const nameEl = body.querySelector('.control102');
        const dateEl = body.querySelector('.control157');
        const canvas = body.querySelector('canvas') || body.querySelector('.bmpview') || body.querySelector('.BMPView');
        const soldiEl = body.querySelector('.control105') || body.querySelector('.control150');
        const figositaEl = body.querySelector('.control151');
        const reputazioneEl = body.querySelector('.control152');
        const studioEl = body.querySelector('.control153');
        const tipaRapportoEl = body.querySelector('.control154');
        const tipaNomeEl = body.querySelector('.control155');
        const scooterEl = body.querySelector('.control156');

        const btnScooter = body.querySelector('.control130');
        const btnNegozi = body.querySelector('.control131');
        const btnDisco = body.querySelector('.control132');
        const btnScuola = body.querySelector('.control136');
        const btnLavoro = body.querySelector('.control137');
        const btnTipa = body.querySelector('.control133');
        const btnCompagnia = body.querySelector('.control134');
        const btnFamiglia = body.querySelector('.control135');
        const btnAbout = body.querySelector('.control120');

        const container = document.createElement('div');
        container.className = 'mobile-dashboard-container';

        function vibrateLight(ms) {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                try { navigator.vibrate(ms); } catch (e) {}
            }
        }

        function emitDeltaPills(pills) {
            if (!pills || !pills.length) return;
            const host = document.getElementById('tm-overlays') || document.body;
            if (!host) return;
            let tray = document.getElementById('tm-delta-tray');
            if (!tray) {
                tray = document.createElement('div');
                tray.id = 'tm-delta-tray';
                host.appendChild(tray);
            }
            pills.forEach((pill) => {
                const span = document.createElement('span');
                span.className = 'tm-delta-pill ' + (pill.positive ? 'delta-pos' : 'delta-neg');
                span.textContent = pill.text;
                tray.appendChild(span);
                setTimeout(() => {
                    if (span.parentNode) span.parentNode.removeChild(span);
                }, 2200);
            });
            vibrateLight(12);
        }

        // Set top header title specifically to "Tabboz Mobile"
        const titleBar = win.querySelector('.title-bar');
        const titleText = win.querySelector('.title-bar-text');
        if (titleText) {
            const hasIcon = titleText.querySelector('img');
            titleText.innerHTML = (hasIcon ? hasIcon.outerHTML : '<img src="../resources/icons/1.gif" height="18" style="vertical-align:middle; margin-right:6px;" />') + 'Tabboz Mobile';
        }
        if (titleBar && !titleBar.querySelector('.dashboard-patente-top-btn')) {
            const patenteTopBtn = document.createElement('button');
            patenteTopBtn.type = 'button';
            patenteTopBtn.className = 'patente-trigger-btn dashboard-patente-top-btn';
            patenteTopBtn.title = 'Patente del Tabbozzo';
            patenteTopBtn.setAttribute('aria-label', 'Patente del Tabbozzo');
            patenteTopBtn.textContent = '🪪';
            patenteTopBtn.addEventListener('click', () => {
                vibrateLight(10);
                if (TM.sfx && typeof TM.sfx.playTap === 'function') TM.sfx.playTap();
                if (TM.shareCard) TM.shareCard.openModal();
            });
            titleBar.appendChild(patenteTopBtn);
        }
        if (titleBar && !titleBar.querySelector('.dashboard-sfx-top-btn')) {
            const sfxTopBtn = document.createElement('button');
            sfxTopBtn.type = 'button';
            sfxTopBtn.id = 'dashboard-sfx-toggle';
            sfxTopBtn.className = 'dashboard-sfx-top-btn';
            function syncSfxButton() {
                const enabled = TM.sfx ? TM.sfx.isEnabled() : true;
                const label = enabled ? 'Disattiva effetti sonori' : 'Attiva effetti sonori';
                sfxTopBtn.textContent = enabled ? '🔊' : '🔇';
                sfxTopBtn.title = label;
                sfxTopBtn.setAttribute('aria-label', label);
                sfxTopBtn.setAttribute('aria-pressed', String(enabled));
                sfxTopBtn.classList.toggle('sfx-muted', !enabled);
            }
            sfxTopBtn.addEventListener('click', () => {
                vibrateLight(8);
                const nextEnabled = (TM.sfx && typeof TM.sfx.toggleEnabled === 'function')
                    ? TM.sfx.toggleEnabled()
                    : true;
                syncSfxButton();
                if (nextEnabled && TM.sfx && typeof TM.sfx.playTap === 'function') {
                    TM.sfx.playTap();
                }
            });
            titleBar.appendChild(sfxTopBtn);
            syncSfxButton();
        }

        const headerCard = document.createElement('div');
        headerCard.className = 'dashboard-header-card';
        if (nameEl) { resetElement(nameEl); headerCard.appendChild(nameEl); }
        if (dateEl) { resetElement(dateEl); headerCard.appendChild(dateEl); }
        const rankPill = document.createElement('button');
        rankPill.type = 'button';
        rankPill.className = 'patente-trigger-btn dashboard-rank-pill';
        rankPill.id = 'dashboard-rank-pill';
        rankPill.addEventListener('click', () => {
            vibrateLight(10);
            if (TM.sfx && typeof TM.sfx.playTap === 'function') TM.sfx.playTap();
            if (TM.shareCard) TM.shareCard.openModal();
        });
        headerCard.appendChild(rankPill);
        container.appendChild(headerCard);

        const heroRow = document.createElement('div');
        heroRow.className = 'dashboard-hero-row';
        if (canvas) { resetElement(canvas); heroRow.appendChild(canvas); }

        const statsCol = document.createElement('div');
        statsCol.className = 'dashboard-stats-col';
        let figMeterFill = null;
        let repMeterFill = null;
        let stuMeterFill = null;

        function buildMeterCard(labelHtml, valueEl, meterClass) {
            const row = document.createElement('div');
            row.className = 'stat-card stat-meter-card';
            const top = document.createElement('div');
            top.className = 'stat-card-top';
            top.innerHTML = '<span class="stat-label">' + labelHtml + '</span>';
            top.appendChild(valueEl);
            const track = document.createElement('div');
            track.className = 'stat-meter-track';
            const fill = document.createElement('div');
            fill.className = 'stat-meter-fill ' + meterClass;
            track.appendChild(fill);
            row.appendChild(top);
            row.appendChild(track);
            return { row, fill };
        }

        if (soldiEl) {
            resetElement(soldiEl);
            const row = document.createElement('div'); row.className = 'stat-card stat-soldi';
            row.innerHTML = '<span class="stat-label">💰 Soldi:</span>';
            row.appendChild(soldiEl);
            statsCol.appendChild(row);
        }
        if (figositaEl) {
            resetElement(figositaEl);
            const built = buildMeterCard('⭐ Figosità:', figositaEl, 'stat-meter-fig');
            figMeterFill = built.fill;
            statsCol.appendChild(built.row);
        }
        if (reputazioneEl) {
            resetElement(reputazioneEl);
            const built = buildMeterCard('👑 Reputazione:', reputazioneEl, 'stat-meter-rep');
            repMeterFill = built.fill;
            statsCol.appendChild(built.row);
        }
        if (studioEl) {
            resetElement(studioEl);
            const built = buildMeterCard('🎓 Studio:', studioEl, 'stat-meter-stu');
            stuMeterFill = built.fill;
            statsCol.appendChild(built.row);
        }
        if (scooterEl) {
            resetElement(scooterEl);
            const row = document.createElement('div'); row.className = 'stat-card';
            row.innerHTML = '<span class="stat-label">🛵 Scooter:</span>';
            row.appendChild(scooterEl);
            statsCol.appendChild(row);
        }
        if (tipaRapportoEl) {
            resetElement(tipaRapportoEl);
            const row = document.createElement('div'); row.className = 'stat-card';
            row.innerHTML = '<span class="stat-label">💋 Tipa:</span>';
            row.appendChild(tipaRapportoEl);
            statsCol.appendChild(row);
        }
        heroRow.appendChild(statsCol);
        container.appendChild(heroRow);

        const navGrid = document.createElement('div');
        navGrid.className = 'dashboard-nav-grid';
        if (btnScooter) { resetElement(btnScooter); btnScooter.innerHTML = '<span>🛵</span> <span>Scooter</span>'; attachButtonHandler(btnScooter, 130, hWnd); navGrid.appendChild(btnScooter); }
        if (btnNegozi) { resetElement(btnNegozi); btnNegozi.innerHTML = '<span>🏬</span> <span>Negozi</span>'; attachButtonHandler(btnNegozi, 131, hWnd); navGrid.appendChild(btnNegozi); }
        if (btnDisco) { resetElement(btnDisco); btnDisco.innerHTML = '<span>🪩</span> <span>Disco</span>'; attachButtonHandler(btnDisco, 132, hWnd); navGrid.appendChild(btnDisco); }
        if (btnScuola) { resetElement(btnScuola); btnScuola.innerHTML = '<span>🎓</span> <span>Scuola</span>'; attachButtonHandler(btnScuola, 136, hWnd); navGrid.appendChild(btnScuola); }
        if (btnLavoro) { resetElement(btnLavoro); btnLavoro.innerHTML = '<span>💼</span> <span>Lavoro</span>'; attachButtonHandler(btnLavoro, 137, hWnd); navGrid.appendChild(btnLavoro); }
        if (btnTipa) { resetElement(btnTipa); btnTipa.innerHTML = '<span>💋</span> <span>Tipa</span>'; attachButtonHandler(btnTipa, 133, hWnd); navGrid.appendChild(btnTipa); }
        if (btnCompagnia) { resetElement(btnCompagnia); btnCompagnia.innerHTML = '<span>👥</span> <span>Compagnia</span>'; attachButtonHandler(btnCompagnia, 134, hWnd); navGrid.appendChild(btnCompagnia); }
        if (btnFamiglia) { resetElement(btnFamiglia); btnFamiglia.innerHTML = '<span>🏠</span> <span>Famiglia</span>'; attachButtonHandler(btnFamiglia, 135, hWnd); navGrid.appendChild(btnFamiglia); }
        [btnScooter, btnNegozi, btnDisco, btnScuola, btnLavoro, btnTipa, btnCompagnia, btnFamiglia]
            .filter(Boolean)
            .forEach((btn) => {
                btn.addEventListener('click', () => {
                    vibrateLight(8);
                    if (TM.sfx && typeof TM.sfx.playTap === 'function') TM.sfx.playTap();
                }, { passive: true });
            });
        container.appendChild(navGrid);

        if (btnAbout) {
            resetElement(btnAbout);
            btnAbout.innerHTML = 'ℹ️ Info su Tabboz Simulator';
            attachButtonHandler(btnAbout, 120, hWnd);
            btnAbout.addEventListener('click', () => {
                vibrateLight(8);
                if (TM.sfx && typeof TM.sfx.playTap === 'function') TM.sfx.playTap();
            }, { passive: true });
            container.appendChild(btnAbout);
        }

        let sfidaToken = null;
        try {
            sfidaToken = new URLSearchParams(window.location.search).get('sfida');
        } catch (e) {}
        let activeSfida = (sfidaToken && TM.shareCard && typeof TM.shareCard.decodeSfida === 'function')
            ? TM.shareCard.decodeSfida(sfidaToken)
            : null;
        let sfidaWonCelebrated = false;
        let sfidaBannerEl = null;
        let sfidaStatusEl = null;
        let sfidaProgressFillEl = null;
        let sfidaWinBtnEl = null;

        if (activeSfida) {
            sfidaBannerEl = document.createElement('div');
            sfidaBannerEl.id = 'sfida-banner';
            sfidaBannerEl.className = 'dashboard-sfida-card';

            const sfidaHeaderRow = document.createElement('div');
            sfidaHeaderRow.className = 'sfida-header-row';

            sfidaStatusEl = document.createElement('span');
            sfidaStatusEl.className = 'sfida-status-text';

            const sfidaDismissBtn = document.createElement('button');
            sfidaDismissBtn.type = 'button';
            sfidaDismissBtn.className = 'sfida-dismiss-btn';
            sfidaDismissBtn.textContent = '✕';
            sfidaDismissBtn.setAttribute('aria-label', 'Chiudi sfida');
            sfidaDismissBtn.addEventListener('click', () => {
                activeSfida = null;
                if (sfidaBannerEl && sfidaBannerEl.parentNode) {
                    sfidaBannerEl.parentNode.removeChild(sfidaBannerEl);
                }
            });

            sfidaHeaderRow.appendChild(sfidaStatusEl);
            sfidaHeaderRow.appendChild(sfidaDismissBtn);

            const sfidaTrack = document.createElement('div');
            sfidaTrack.className = 'sfida-progress-track';
            sfidaProgressFillEl = document.createElement('div');
            sfidaProgressFillEl.className = 'sfida-progress-fill';
            sfidaTrack.appendChild(sfidaProgressFillEl);

            sfidaWinBtnEl = document.createElement('button');
            sfidaWinBtnEl.type = 'button';
            sfidaWinBtnEl.className = 'sfida-win-btn';
            sfidaWinBtnEl.textContent = '🪪 Condividi vittoria';
            sfidaWinBtnEl.style.display = 'none';
            sfidaWinBtnEl.addEventListener('click', () => {
                vibrateLight(10);
                if (TM.sfx && typeof TM.sfx.playTap === 'function') TM.sfx.playTap();
                if (TM.shareCard && typeof TM.shareCard.openModal === 'function') {
                    TM.shareCard.openModal();
                }
            });

            sfidaBannerEl.appendChild(sfidaHeaderRow);
            sfidaBannerEl.appendChild(sfidaTrack);
            sfidaBannerEl.appendChild(sfidaWinBtnEl);
            container.appendChild(sfidaBannerEl);
        }

        function updateSfidaBanner(rank) {
            if (!activeSfida || !sfidaBannerEl || !sfidaBannerEl.parentNode) return;
            const myScore = rank.score;
            const target = activeSfida.s;
            const won = myScore > target;
            const pct = target > 0 ? Math.min(100, Math.max(0, Math.round((myScore / target) * 100))) : 100;

            if (sfidaProgressFillEl) {
                sfidaProgressFillEl.style.width = pct + '%';
            }
            if (won) {
                sfidaBannerEl.classList.add('sfida-won');
                if (sfidaStatusEl) {
                    sfidaStatusEl.textContent = '🏆 Hai battuto ' + activeSfida.n + '! (' + myScore + ' vs ' + target + ' pt)';
                }
                if (sfidaWinBtnEl) {
                    sfidaWinBtnEl.style.display = 'inline-flex';
                }
                if (!sfidaWonCelebrated) {
                    sfidaWonCelebrated = true;
                    if (TM.sfx && typeof TM.sfx.playFanfare === 'function') TM.sfx.playFanfare();
                }
            } else {
                sfidaBannerEl.classList.remove('sfida-won');
                if (sfidaStatusEl) {
                    sfidaStatusEl.textContent = '⚔️ Sfida di ' + activeSfida.n + ': batti ' + activeSfida.r + ' (' + target + ' pt) — Tu: ' + myScore + ' pt';
                }
                if (sfidaWinBtnEl) {
                    sfidaWinBtnEl.style.display = 'none';
                }
            }
        }

        let introDismissed = false;
        try {
            introDismissed = Boolean(window.localStorage && window.localStorage.getItem('tabboz_mobile_intro_dismissed') === '1');
        } catch (e) {}
        if (!introDismissed) {
            const introCard = document.createElement('div');
            introCard.className = 'dashboard-intro-card';
            introCard.innerHTML = '<div class="intro-title">📼 Milano, 1997 — Benvenuto Tabbozzo!</div><div class="intro-text">Fai soldi in Lire, alza Figosità e Reputazione, trucca lo scooter e conquista la tipa. Tocca <strong>🪪 Patente</strong> per condividere la tua scheda!</div>';
            const dismissBtn = document.createElement('button');
            dismissBtn.type = 'button';
            dismissBtn.className = 'intro-dismiss-btn';
            dismissBtn.textContent = 'Capito!';
            dismissBtn.addEventListener('click', () => {
                try {
                    if (window.localStorage) window.localStorage.setItem('tabboz_mobile_intro_dismissed', '1');
                } catch (e) {}
                if (introCard.parentNode) introCard.parentNode.removeChild(introCard);
            });
            introCard.appendChild(dismissBtn);
            container.appendChild(introCard);
        }

        body.innerHTML = '';
        body.appendChild(container);

        let prevSnapshot = null;
        let baselineReady = false;

        function syncRankAndDeltas(emitDeltas) {
            if (!TM.shareCard) return;
            let storage = null;
            try { storage = window.localStorage; } catch (e) {}
            const stats = TM.shareCard.readLiveStats(document, storage);
            const rank = TM.shareCard.computeTabbozRank(stats);

            rankPill.textContent = rank.badge + ' ' + rank.title + ' · 🪪 Patente';
            rankPill.style.setProperty('--rank-accent', rank.color);
            if (figMeterFill) {
                const figVal = Math.max(0, Math.min(100, Number(stats.figosita) || 0));
                figMeterFill.style.width = figVal + '%';
            }
            if (repMeterFill) {
                const repVal = Math.max(0, Math.min(100, Number(stats.reputazione) || 0));
                repMeterFill.style.width = repVal + '%';
            }
            if (stuMeterFill) {
                const stuVal = Math.max(0, Math.min(100, Number(stats.studio) || 0));
                stuMeterFill.style.width = stuVal + '%';
                stuMeterFill.classList.toggle('meter-low', stuVal < 40);
                stuMeterFill.classList.toggle('meter-mid', stuVal >= 40 && stuVal < 60);
                stuMeterFill.classList.toggle('meter-high', stuVal >= 60);
            }
            updateSfidaBanner(rank);

            if (emitDeltas && prevSnapshot) {
                const soldiDelta = stats.soldiLire - prevSnapshot.soldiLire;
                const figDelta = stats.figosita - prevSnapshot.figosita;
                const repDelta = stats.reputazione - prevSnapshot.reputazione;
                const studioDelta = stats.studio - prevSnapshot.studio;
                const diffs = [
                    { label: 'L.', delta: soldiDelta, isLire: true },
                    { label: 'Fig', delta: figDelta, isLire: false },
                    { label: 'Rep', delta: repDelta, isLire: false },
                    { label: 'Studio', delta: studioDelta, isLire: false }
                ];
                const pills = [];
                diffs.forEach((item) => {
                    if (item.delta !== 0) {
                        const text = TM.shareCard.formatDeltaPill(item.label, item.delta, item.isLire);
                        if (text) pills.push({ text, positive: item.delta > 0 });
                    }
                });
                if (pills.length) {
                    emitDeltaPills(pills);
                    if (TM.sfx) {
                        if (soldiDelta > 0) {
                            if (typeof TM.sfx.playCash === 'function') TM.sfx.playCash();
                        } else if (figDelta > 0 || repDelta > 0 || studioDelta > 0) {
                            if (typeof TM.sfx.playPositive === 'function') TM.sfx.playPositive();
                        } else if (soldiDelta < 0 || figDelta < 0 || repDelta < 0 || studioDelta < 0) {
                            if (typeof TM.sfx.playNegative === 'function') TM.sfx.playNegative();
                        }
                    }
                }
            }

            prevSnapshot = {
                soldiLire: stats.soldiLire,
                figosita: stats.figosita,
                reputazione: stats.reputazione,
                studio: stats.studio
            };
        }

        syncRankAndDeltas(false);
        setTimeout(() => {
            syncRankAndDeltas(false);
            baselineReady = true;
        }, 300);

        if (typeof MutationObserver !== 'undefined') {
            const watched = [soldiEl, figositaEl, reputazioneEl, studioEl, scooterEl, tipaRapportoEl, tipaNomeEl].filter(Boolean);
            if (watched.length) {
                const observer = new MutationObserver(() => {
                    syncRankAndDeltas(baselineReady);
                });
                watched.forEach((el) => {
                    observer.observe(el, { childList: true, characterData: true, subtree: true });
                });
            }
        }
    }

    function transformAbout(win, hWnd) {
        const body = win.querySelector('.window-body') || win.querySelector('[class*="window-body"]');
        if (!body) return;

        const banner = body.querySelector('img.control257') || body.querySelector('img');
        const btnNorme = body.querySelector('.control113');
        const btnOk = getButtonOk(body) || body.querySelector('button');

        const container = document.createElement('div');
        container.className = 'mobile-screen-container mobile-about-view';

        if (banner) {
            resetElement(banner);
            const card = document.createElement('div');
            card.className = 'about-hero-card';
            card.appendChild(banner);
            container.appendChild(card);
        }

        const infoCard = document.createElement('div');
        infoCard.className = 'about-info-card';
        infoCard.innerHTML = `
            <div class="about-title">Tabboz Mobile</div>
            <div class="about-version">Versione 0.92q (PWA Modern Edition)</div>
            <div class="about-section">
                <div class="about-heading">Versione Mobile creata da:</div>
                <div class="about-text">Alessandro Linzi</div>
            </div>
            <div class="about-section">
                <div class="about-heading">Autori originali del Tabboz Simulator:</div>
                <div class="about-text">Andrea Bonomi & Emanuele Caccialanza</div>
            </div>
            <div class="about-section">
                <div class="about-heading">Beta testers originali:</div>
                <div class="about-text">Daniele Gazzarri, Dino Lucci, Giulio Lucci</div>
            </div>
            <div class="about-section">
                <div class="about-heading">Licenze Open Source:</div>
                <div class="about-text">GNU GPL-3.0 (Tabboz Simulator) · MPL-2.0 (Novantotto Win32 bridge)</div>
            </div>
            <div class="about-warning">
                ⚠️ Questo programma contiene un linguaggio talvolta offensivo; ogni riferimento a persone e cose è puramente casuale.
            </div>
        `;
        container.appendChild(infoCard);

        const privacyLink = document.createElement('a');
        privacyLink.className = 'mobile-btn secondary about-privacy-link';
        privacyLink.href = 'privacy.html';
        privacyLink.target = '_blank';
        privacyLink.rel = 'noopener noreferrer';
        privacyLink.textContent = '🔒 Privacy & Info Legali (GDPR)';
        container.appendChild(privacyLink);

        if (btnNorme) {
            resetElement(btnNorme);
            btnNorme.className = 'dlg_item control113 mobile-btn secondary';
            btnNorme.innerHTML = '📜 Norme di utilizzo';
            attachButtonHandler(btnNorme, 113, hWnd);
            container.appendChild(btnNorme);
        }

        if (btnOk) {
            resetElement(btnOk);
            btnOk.className = 'dlg_item control1 button_ok mobile-btn primary';
            btnOk.innerHTML = '✓ Torna alla Dashboard';
            attachButtonHandler(btnOk, 1, hWnd);
            const bar = document.createElement('div');
            bar.className = 'mobile-bottom-bar';
            bar.appendChild(btnOk);
            container.appendChild(bar);
        }

        body.innerHTML = '';
        body.appendChild(container);
    }

    function transformSplash(win, hWnd) {
        const body = win.querySelector('.window-body') || win.querySelector('[class*="window-body"]');
        if (!body) return;

        const titleBar = win.querySelector('.title-bar');
        if (titleBar) titleBar.style.display = 'none';

        const img = body.querySelector('img.control202') || body.querySelector('img');
        const container = document.createElement('div');
        container.className = 'mobile-screen-container mobile-splash-view';

        if (img) {
            resetElement(img);
            const windowCard = document.createElement('div');
            windowCard.className = 'splash-window-card';

            const windowBar = document.createElement('div');
            windowBar.className = 'splash-window-bar';
            windowBar.innerHTML = '<span class="splash-window-title">TABBOZ SIMULATOR \'97</span><span class="splash-window-box" aria-hidden="true"></span>';

            const artBezel = document.createElement('div');
            artBezel.className = 'splash-art-bezel';
            artBezel.appendChild(img);

            windowCard.appendChild(windowBar);
            windowCard.appendChild(artBezel);
            container.appendChild(windowCard);
        }

        const startBtn = document.createElement('button');
        startBtn.className = 'dlg_item control202 mobile-btn primary splash-start-btn';
        startBtn.setAttribute('data-class', 'BorBtn');
        startBtn.innerHTML = '⚡ TOCCA PER GIOCARE ⚡';

        attachButtonHandler(startBtn, 202, hWnd);
        const startGameClick = startBtn.onclick;
        startBtn.onclick = function (event) {
            if (typeof TM.armHistoryBack === 'function') TM.armHistoryBack();
            startGameClick.call(this, event);
        };
        const splashPrivacyLink = document.createElement('a');
        splashPrivacyLink.className = 'splash-privacy-link';
        splashPrivacyLink.href = 'privacy.html';
        splashPrivacyLink.textContent = '🔒 Privacy & Info Legali (zero cookie)';
        splashPrivacyLink.addEventListener('click', (e) => {
            e.stopPropagation();
        });

        markBound(container);
        container.addEventListener('click', (e) => {
            if (e.target !== startBtn && !splashPrivacyLink.contains(e.target)) startBtn.click();
        });
        container.appendChild(startBtn);
        container.appendChild(splashPrivacyLink);

        body.innerHTML = '';
        body.appendChild(container);
    }

    function transformExitSession(win, hWnd) {
        const body = win.querySelector('.window-body') || win.querySelector('[class*="window-body"]');
        if (!body) return;

        const icon = body.querySelector('img[src*="ZSPEGNIMI"]') || body.querySelector('img');
        const radioClose = body.querySelector('input.control101') || body.querySelector('input[type="radio"]');
        const radioShutdown = body.querySelector('input.control102');
        const btnHelp = body.querySelector('button.control110') || body.querySelector('.control110');
        const btnCancel = getButtonCancel(body) || body.querySelector('button.control2') || body.querySelector('button.control2');
        const btnOk = getButtonOk(body) || body.querySelector('button.control1') || body.querySelector('button.control1');

        const container = document.createElement('div');
        container.className = 'mobile-screen-container mobile-exit-view';

        // Header Card
        const headerCard = document.createElement('div');
        headerCard.className = 'exit-header-card';
        if (icon) {
            resetElement(icon);
            icon.className = 'exit-icon';
            headerCard.appendChild(icon);
        }
        const promptEl = document.createElement('div');
        promptEl.className = 'exit-prompt-text';
        promptEl.innerText = 'Scegli cosa vuoi fare:';
        headerCard.appendChild(promptEl);
        container.appendChild(headerCard);

        // Options List Card
        const optionsCard = document.createElement('div');
        optionsCard.className = 'exit-options-card';

        // Option 1: Chiudi il Tabboz Simulator
        const opt1 = document.createElement('div');
        opt1.className = 'exit-option-card active';
        opt1.dataset.controlId = '101';
        const radio1 = radioClose || document.createElement('input');
        resetElement(radio1);
        radio1.type = 'radio';
        radio1.name = 'bor_radio16';
        radio1.checked = true;
        radio1.className = 'dlg_item control101 exit-radio-input';
        
        opt1.innerHTML = `
            <div class="exit-radio-indicator checked"></div>
            <div class="exit-option-content">
                <div class="exit-option-title">🚪 Chiudi il Tabboz Simulator</div>
                <div class="exit-option-desc">Salva i progressi della partita ed esci dal simulatore.</div>
            </div>
        `;
        opt1.prepend(radio1);
        optionsCard.appendChild(opt1);

        // Option 2: Spegni il computer ed esci di casa
        const opt2 = document.createElement('div');
        opt2.className = 'exit-option-card';
        opt2.dataset.controlId = '102';
        const radio2 = radioShutdown || document.createElement('input');
        resetElement(radio2);
        radio2.type = 'radio';
        radio2.name = 'bor_radio16';
        radio2.checked = false;
        radio2.className = 'dlg_item control102 exit-radio-input';

        opt2.innerHTML = `
            <div class="exit-radio-indicator"></div>
            <div class="exit-option-content">
                <div class="exit-option-title">⚡ Spegni il computer ed esci di casa</div>
                <div class="exit-option-desc">Pubblicità Progresso per il recupero dei giovani disadattati.</div>
            </div>
        `;
        opt2.prepend(radio2);
        optionsCard.appendChild(opt2);

        container.appendChild(optionsCard);

        // Interactive Selection Logic
        function selectOption(controlId) {
            const isOpt1 = controlId === 101;
            radio1.checked = isOpt1;
            radio2.checked = !isOpt1;
            opt1.classList.toggle('active', isOpt1);
            opt2.classList.toggle('active', !isOpt1);
            opt1.querySelector('.exit-radio-indicator').classList.toggle('checked', isOpt1);
            opt2.querySelector('.exit-radio-indicator').classList.toggle('checked', !isOpt1);
        }

        bindSelect(opt1, 101, hWnd, () => selectOption(101));
        bindSelect(opt2, 102, hWnd, () => selectOption(102));

        // Help button
        if (btnHelp) {
            resetElement(btnHelp);
            btnHelp.className = 'dlg_item control110 exit-help-btn';
            btnHelp.innerHTML = 'ℹ️ Info: Spegni il computer ed esci di casa';
            attachButtonHandler(btnHelp, 110, hWnd);
            container.appendChild(btnHelp);
        }

        // Action Buttons Bar
        const bar = document.createElement('div');
        bar.className = 'mobile-bottom-bar';
        if (btnCancel) {
            resetElement(btnCancel);
            btnCancel.className = 'dlg_item control2 button_cancel mobile-btn secondary';
            btnCancel.innerHTML = 'Annulla';
            attachButtonHandler(btnCancel, 2, hWnd);
            bar.appendChild(btnCancel);
        }
        if (btnOk) {
            resetElement(btnOk);
            btnOk.className = 'dlg_item control1 button_ok mobile-btn primary';
            btnOk.innerHTML = '✓ Conferma';
            attachButtonHandler(btnOk, 1, hWnd);
            bar.appendChild(btnOk);
        }
        container.appendChild(bar);

        body.innerHTML = '';
        body.appendChild(container);
    }

    function transformGeneric(win, hWnd) {
        const body = win.querySelector('.window-body') || win.querySelector('[class*="window-body"]');
        if (!body) return;

        // Hide legacy decorative shades
        body.querySelectorAll('.BorShade, .ws_border, .horizontal_bump, .vertical_bump, .horizontal_bump_alt, .vertical_bump_alt').forEach(el => {
            if (!el.classList.contains('dlg_item')) el.style.display = 'none';
        });

        // Ensure all interactive controls have reset position and are touchable
        body.querySelectorAll('.dlg_item, button, input, select, textarea, img, canvas').forEach(el => {
            resetElement(el);
        });

        // Reset non-dlg statics and labels
        body.querySelectorAll('.control, label').forEach(el => {
            el.style.position = 'static';
            el.style.left = 'auto';
            el.style.top = 'auto';
            el.style.width = 'auto';
            el.style.height = 'auto';
        });

        // Automatically wire all buttons with attachButtonHandler
        body.querySelectorAll('button, .button_ok, .button_cancel, .dlg_item[data-class="BUTTON"], .dlg_item[data-class="BorBtn"]').forEach(btn => {
            const m = btn.className.match(/control(\d+)/) || btn.className.match(/\d+/);
            const controlId = m ? Number(m[1] || m[0]) : null;
            if (controlId !== null) {
                if (!btn.classList.contains('mobile-btn')) {
                    btn.classList.add('mobile-btn');
                    if (controlId === 1 || btn.classList.contains('button_ok')) {
                        btn.classList.add('primary');
                    } else if (controlId === 2 || btn.classList.contains('button_cancel')) {
                        btn.classList.add('secondary');
                    } else {
                        btn.classList.add('primary');
                    }
                }
                attachButtonHandler(btn, controlId, hWnd);
            }
        });
    }

    TM.registerTransformers({
        1: transformDashboard,
        2: transformAbout,
        12: transformSplash,
        16: transformExitSession,
    });

    TM.setGenericTransformer(transformGeneric);

})(window.TabbozMobile);
