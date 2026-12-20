# Informativa Privacy e Note Legali — Tabboz Mobile

> **English summary:** Tabboz Mobile is a static, client-side Progressive Web App (PWA) hosted on GitHub Pages. It sets **zero cookies**, loads **zero third-party scripts, fonts, CDNs, or analytics**, and generates the "Patente del Tabbozzo" image **100% locally** on your device via HTML5 Canvas. Only strictly necessary local browser storage (`localStorage` and Service Worker Cache API) is used for game saves, UI state, and offline playback (ePrivacy Directive Art. 5(3)). GitHub Pages records IP addresses in technical server logs for security and delivery (GDPR Art. 13). Distributed under **GNU GPL-3.0** (original game) and **MPL-2.0** (Win32 bridge).

---

## 1. Titolare del trattamento e contatti

Il manutentore di questo fork web/mobile di Tabboz Simulator è **Alessandro Linzi**.

Per qualsiasi richiesta relativa alla privacy, al trattamento dei dati o all'esercizio dei diritti previsti dal Regolamento (UE) 2016/679 (GDPR), è possibile contattare il manutentore tramite GitHub:

- Segnalazioni / richieste: [github.com/linzialessandro/Tabboz_mobile/issues](https://github.com/linzialessandro/Tabboz_mobile/issues)
- Profilo GitHub: [@linzialessandro](https://github.com/linzialessandro)

---

## 2. Zero cookie, zero tracciamento e zero terze parti

Tabboz Mobile è progettato secondo il principio di *privacy by design*:

- **Nessun cookie** (né di profilazione, né analitico, né tecnico).
- **Nessun sistema di analytics o telemetria.**
- **Nessun font esterno, CDN, pixel di tracciamento o SDK di terze parti:** tutte le risorse necessarie al funzionamento del gioco sono servite direttamente dallo stesso dominio.
- **Elaborazione 100% locale:**
  - sia la **"Patente del Tabbozzo"** sia le card condivisibili **"Disastro del Giorno"** vengono generate interamente sul dispositivo dell'utente tramite HTML5 Canvas, senza inviare alcun dato a server esterni;
  - gli effetti sonori retro sono sintetizzati al 100% localmente tramite **WebAudio API**, senza caricare file audio esterni;
  - i link di sfida tra amici (`?sfida=...`) vengono decodificati e confrontati al 100% lato client nel browser, con zero tracciamento o archiviazione lato server.

---

## 3. Archiviazione locale strettamente necessaria (ePrivacy)

Ai sensi dell'**art. 5(3) della Direttiva 2002/58/CE (Direttiva ePrivacy)** e delle **Linee guida cookie e altri strumenti di tracciamento del Garante per la protezione dei dati personali (10 giugno 2021)**, l'applicazione utilizza esclusivamente archiviazione tecnica locale strettamente necessaria a fornire il servizio richiesto dall'utente:

- **`localStorage`**:
  - `HKEY_CURRENT_USER\Software\Obscured Truckware\Tabboz Simulator 32\*` — stato corrente della partita (registro emulato del simulatore).
  - `tabboz_slot_1`, `tabboz_slot_2`, `tabboz_slot_3` — slot di salvataggio espliciti gestiti dall'utente.
  - `tabboz_mobile_intro_dismissed` — preferenza tecnica che memorizza la chiusura del banner introduttivo.
  - `tabboz_mobile_sfx_enabled` — preferenza tecnica locale per attivare o silenziare gli effetti sonori WebAudio (valore `1` o `0`).
- **Cache API del Service Worker**:
  - `tabboz-mobile-*` — cache locale dei file dell'applicazione per consentire il funzionamento offline della PWA.

Poiché non vengono utilizzati cookie né strumenti di tracciamento o profilazione, e lo storage locale è esclusivamente tecnico e strettamente necessario, **non è richiesto alcun banner cookie né consenso preventivo**.

### Come cancellare tutti i dati locali

I dati salvati restano esclusivamente sul tuo dispositivo e possono essere eliminati in qualsiasi momento:

1. **Dall'interno del gioco:** apri **Gestione Salvataggi** (pulsante 💾) per eliminare i singoli slot di salvataggio.
2. **Dalle impostazioni del browser:** cancella i dati del sito (*Dati dei siti / Archiviazione locale / Cache*) per questo dominio dalle impostazioni di privacy del tuo browser.

---

## 4. Hosting su GitHub Pages (GDPR art. 13)

Il sito statico è ospitato su **GitHub Pages**, un servizio fornito da **GitHub, Inc.** (USA).

Quando visiti le pagine del gioco, GitHub registra automaticamente l'indirizzo IP e i metadati tecnici della richiesta nei propri log di server per finalità tecniche di erogazione del servizio, sicurezza e prevenzione di abusi, in qualità di fornitore dell'infrastruttura di hosting. Il trattamento avviene in conformità al [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) e ai meccanismi di trasferimento internazionali applicabili, incluso l'**EU-US Data Privacy Framework (DPF)**.

Il manutentore di Tabboz Mobile non ha accesso ai log di server né agli indirizzi IP dei visitatori.

---

## 5. Licenze Open Source e attribuzioni

- **Tabboz Simulator** è software libero distribuito sotto licenza **GNU General Public License v3.0 (GPL-3.0)** (vedi [`LICENSE`](LICENSE)).
  - **Autori originali (1997–2001):** Andrea Bonomi & Emanuele Caccialanza — *Obscured Truckware*.
  - **Repository upstream:** [github.com/andreax79/tabboz](https://github.com/andreax79/tabboz)
- **Bridge Win32 mobile:** deriva da **Novantotto**, distribuito sotto **Mozilla Public License 2.0 (MPL-2.0)** (avviso mantenuto in [`mobile/js/win32-bridge.js`](mobile/js/win32-bridge.js)).

---

## 6. Nota satirica e storica (1997)

Tabboz Simulator è un'opera satirica e parodistica nata negli anni '90 che ironizza sulla cultura giovanile milanese dell'epoca. Il gioco conserva fedelmente i testi originali e contiene linguaggio e situazioni fittizie d'epoca (ad esempio riferimenti a *"sizze"* o risse immaginarie).

- **Pubblico consigliato:** utenti consapevoli (**14+**).
- **Nessuna monetizzazione:** nessun acquisto in-app, nessuna pubblicità e nessuna raccolta di dati personali.

---

## 7. Diritti dell'interessato e reclamo (GDPR artt. 15–22)

Ai sensi degli **artt. 15–22 del GDPR**, l'interessato ha diritto di chiedere l'accesso, la rettifica, la cancellazione, la limitazione del trattamento, la portabilità dei dati e di opporsi al trattamento, ove applicabile. Poiché Tabboz Mobile non raccoglie né conserva dati personali su server propri, i dati di gioco risiedono unicamente sul dispositivo dell'utente e sono sotto il suo pieno controllo.

È sempre fatto salvo il diritto di proporre reclamo all'Autorità di controllo competente; per l'Italia, il **Garante per la protezione dei dati personali**: [www.garanteprivacy.it](https://www.garanteprivacy.it).
