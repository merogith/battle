/**
 * Online PvP: Supabase-backed room code, draft sync, host-authoritative battle snapshots.
 * Depends: global supabase from UMD bundle, window.__PBS_SUPABASE_* from online-config.js
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'pbs_online_display_name';
    const ENGINE_PROTOCOL = 1;
    const ROOM_RULE_KEYS = ['draftGrades', 'mechanics', 'classicMode', 'randomWeather', 'randomTerrain', 'partySize', 'pvpBattleItems'];
    const JOIN_ROOM_MESSAGES = {
        bad_code: 'Enter the code your host shared.',
        not_found: 'Room not found. Check the code or ask the host for a new one.',
        closed: 'This room has closed. Ask for a new code.',
        full: 'Room is full — another player already joined.',
        not_configured: 'Online rooms are unavailable.',
        lookup_failed: 'Could not look up the room. Check your connection and try again.',
    };

    let client = null;
    let roomId = null;
    let roomCode = null;
    let role = null; // 1 host (P1), 2 guest (P2)
    let channel = null;
    let lastRemoteSeq = 0;
    let pendingDraftWrite = null;
    let pendingGuestJoin = null;
    let guestRules = null;
    let nativeRoomReady = false;
    let pushDataQueue = Promise.resolve();
    let remoteRowQueue = Promise.resolve();
    let roomDeparture = null;
    let roomDepartureSeq = 0;
    let departureRequest = null;
    let hostResolving = false;
    // Highest battle turn the host has already resolved locally. Fences
    // consumeRemoteForHost / the guest-timeout path against re-resolving a turn
    // we already advanced past (a re-delivered row, or a timeout racing a real
    // pick). Reset to 0 at battle start (afterHostStartBattle) and in dispose().
    let hostLastResolvedTurn = 0;
    let hostPendingPublication = null;
    let hostPublicationTimer = null;
    const HOST_PUBLISH_RETRY_MS = [500, 1500, 3000];
    // Per-room caller token (ISSUE-020). Host receives this from
    // try_create_pvp_room; guest receives a different one from
    // try_join_pvp_room. All subsequent writes go through pvp_push_data
    // which validates the token server-side. Cleared in dispose().
    let roomToken = null;
    const inRoom = (id, token) => roomId === id && roomToken === token;

    // Supabase JS SDK is loaded lazily (only when Online PvP is actually entered) so the
    // offline/first-paint boot path carries no third-party script. Memoized: concurrent callers
    // share one load; a failed load resets so a later retry can re-attempt.
    let _sdkLoadPromise = null;
    const SUPABASE_SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';

    function configured() {
        const u = global.__PBS_SUPABASE_URL;
        const k = global.__PBS_SUPABASE_ANON_KEY;
        const ks = k != null ? String(k) : '';
        if (!u || !k) return false;
        if (String(u).includes('YOUR_PROJECT')) return false;
        if (ks.includes('YOUR_ANON') || ks.includes('YOUR_PROJECT') || ks === 'YOUR_ANON_OR_PUBLISHABLE_KEY') return false;
        return ks.length > 20;
    }

    function getClient() {
        if (client) return client;
        if (!global.supabase || !global.supabase.createClient) {
            console.warn('[OnlinePvP] Supabase JS not loaded');
            return null;
        }
        if (!configured()) return null;
        client = global.supabase.createClient(global.__PBS_SUPABASE_URL, global.__PBS_SUPABASE_ANON_KEY, {
            auth: { persistSession: false, autoRefreshToken: false }
        });
        return client;
    }

    function randomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let s = '';
        for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
        return s;
    }

    function randomGuestToken() {
        const bytes = global.crypto.getRandomValues(new Uint8Array(24));
        return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    }

    function mergeData(prev, patch) {
        const base = prev && typeof prev === 'object' ? deepClone(prev) : {};
        return Object.assign(base, patch);
    }

    function departureKey(player) { return `p${player}_departure`; }

    function readDeparture(room) {
        const confirmed = [1, 2].flatMap(player => {
            const departure = room?.[departureKey(player)];
            if (!departure || !['draft', 'battle', 'between-rounds'].includes(departure.phase) ||
                !Number.isSafeInteger(departure.afterSeq) || !Number.isSafeInteger(departure.round) ||
                !Number.isSafeInteger(departure.p1Wins) || !Number.isSafeInteger(departure.p2Wins) ||
                departure.afterSeq < 1 || departure.round < 1 || departure.p1Wins < 0 || departure.p2Wins < 0) return [];
            const winner = departure.phase === 'draft' ? null : 3 - player;
            return [{ ...departure, player, winner }];
        });
        // The flags occupy different top-level fields, so ordinary turn and
        // draft writes cannot erase a departure. In a simultaneous exit both
        // clients sort the same confirmed receipts, even after reconnecting.
        const first = confirmed.sort((a, b) => a.afterSeq - b.afterSeq || a.player - b.player)[0];
        if (!first) return null;
        const p1Wins = first.p1Wins + (first.phase === 'battle' && first.winner === 1 ? 1 : 0);
        const p2Wins = first.p2Wins + (first.phase === 'battle' && first.winner === 2 ? 1 : 0);
        return { ...first, p1Wins, p2Wins };
    }

    function completedMatch(room) {
        const target = Math.ceil((room.match_options?.match_format || 1) / 2);
        return room.phase === 'done' && (target === 1 || room.p1_wins >= target || room.p2_wins >= target);
    }

    function awaitRoomRequest(request, signal) {
        if (!signal) return request;
        const timeoutError = new Error('The room request timed out. Check your connection and try again.');
        if (signal.aborted) throw timeoutError;
        const pending = typeof request.abortSignal === 'function' ? request.abortSignal(signal) : request;
        return new Promise((resolve, reject) => {
            const onTimeout = () => reject(timeoutError);
            signal.addEventListener('abort', onTimeout, { once: true });
            Promise.resolve(pending).then(resolve, reject).finally(() => signal.removeEventListener('abort', onTimeout));
        });
    }

    async function fetchRoomByCode(code, signal) {
        const sb = getClient();
        if (!sb) return { error: 'not_configured' };
        const c = String(code || '').trim().toUpperCase();
        if (c.length < 4) return { error: 'bad_code' };
        // Explicit columns (not '*'): the token columns added in migration 006
        // are SELECT-revoked for anon, and the client never needs them.
        const { data, error } = await awaitRoomRequest(
            sb.from('pvp_rooms').select('id, code, data, updated_at').eq('code', c).maybeSingle(), signal);
        if (error) {
            console.warn('[OnlinePvP] look up room', error);
            return { error: 'lookup_failed' };
        }
        if (!data) return { error: 'not_found' };
        return { room: data };
    }

    function joinRoomError(code) {
        const message = Object.hasOwn(JOIN_ROOM_MESSAGES, code) ? JOIN_ROOM_MESSAGES[code]
            : 'Could not confirm the room. Check your connection and try again.';
        return new Error(message, { cause: code });
    }

    function deepClone(o) {
        return typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o));
    }

    function draftRows(rows) {
        return rows.map(({ name, build }) => ({ name, build }));
    }

    function supportsNativeEngine(room) {
        return room.host_engine_protocol === ENGINE_PROTOCOL && room.guest_engine_protocol === ENGINE_PROTOCOL;
    }

    function nativeChoiceKey(player) {
        return player === 1 ? 'native_p1_choice' : 'native_p2_choice';
    }

    function readNativeChoice(room, player) {
        const pick = room[nativeChoiceKey(player)];
        if (!pick || pick.revision !== room.battle.pending_turn || pick.round !== (room.round_number || 1)) return null;
        return pick.action ? pick : null;
    }

    // Native choices are written independently of the authoritative board and
    // carry its revision. A late request cannot overwrite a newer board.
    function withNativeChoices(room) {
        if (room.battle?.engine !== 'showdown') return room;
        const p1 = readNativeChoice(room, 1);
        const p2 = readNativeChoice(room, 2);
        return {
            ...room,
            battle: {
                ...room.battle,
                p1_pick: p1?.action || null,
                p2_pick: p2?.action || null,
                p1_gimmick: p1?.gimmick || null,
                p2_gimmick: p2?.gimmick || null
            }
        };
    }

    function nativeRequest(state, player) {
        return state.battleEngine === 'showdown' ? state.nativeRequests?.[player - 1] : null;
    }

    function encodeAction(action) {
        return {
            moveIndex: action.moveIndex,
            switchIndex: action.switchIndex,
            aiMoveName: action.aiMove?.name || null
        };
    }

    /** Keys copied from host settings into match contract (guest must not use local settings). */
    function buildMatchOptionsFromSettings(settings) {
        if (!settings) return {};
        return {
            animations: !!settings.animations,
            musicEnabled: !!settings.musicEnabled,
            soundEnabled: !!settings.soundEnabled,
            weatherAnimation: !!settings.weatherAnimation,
            terrainBackground: !!settings.terrainBackground,
            draftGrades: Array.isArray(settings.draftGrades) ? deepClone(settings.draftGrades) : [1, 2, 3, 4],
            mechanics: settings.mechanics ? deepClone(settings.mechanics) : {},
            classicMode: !!settings.classicMode,
            randomWeather: !!settings.randomWeather,
            randomTerrain: !!settings.randomTerrain,
            partySize: settings.partySize,
            pvpBattleItems: !!settings.pvpBattleItems,
            battleLogDock: !!settings.battleLogDock,
            minGen: null,
            maxGen: null,
            timer_preset: (settings && settings.timer_preset) || 'none'
        };
    }

    function applyMatchOptionsToSettings(match, settings) {
        if (!match || !settings) return;
        if (role === 2 && guestRules?.settings !== settings) {
            guestRules = { settings, local: Object.fromEntries(ROOM_RULE_KEYS.map(key => [key, settings[key]])) };
        }
        for (const key of ROOM_RULE_KEYS) {
            if (match[key] !== undefined) settings[key] = deepClone(match[key]);
        }
        if (match.timer_preset !== undefined) {
            global.__onlineMatchTimerPreset = match.timer_preset === 'fast' || match.timer_preset === 'slow' ? match.timer_preset : 'none';
        }
        if (match.match_format !== undefined) {
            global.__onlineMatchFormat = (match.match_format === 3 || match.match_format === 5) ? match.match_format : 1;
        }
    }

    function exportBattleSnapshot(state) {
        const revealed = state.revealedFoe && state.revealedFoe instanceof Set
            ? Array.from(state.revealedFoe)
            : (Array.isArray(state.revealedFoe) ? state.revealedFoe : []);
        const snap = {
            turnNumber: state.turnNumber,
            isOver: !!state.isOver,
            isLocked: !!state.isLocked,
            weather: state.weather,
            weatherTurns: state.weatherTurns,
            terrain: state.terrain,
            terrainTurns: state.terrainTurns,
            trickRoom: state.trickRoom,
            gravity: state.gravity,
            magicRoom: state.magicRoom,
            wonderRoom: state.wonderRoom,
            pSide: deepClone(state.pSide),
            fSide: deepClone(state.fSide),
            usedMega: state.usedMega,
            usedZ: state.usedZ,
            usedDyna: state.usedDyna,
            usedTera: state.usedTera,
            fUsedMega: state.fUsedMega,
            fUsedZ: state.fUsedZ,
            fUsedDyna: state.fUsedDyna,
            fUsedTera: state.fUsedTera,
            p1GimmickIntent: state.p1GimmickIntent ? deepClone(state.p1GimmickIntent) : null,
            p2GimmickIntent: state.p2GimmickIntent ? deepClone(state.p2GimmickIntent) : null,
            playerParty: deepClone(state.playerParty),
            foeParty: deepClone(state.foeParty),
            pActiveName: state.pActive && state.pActive.name,
            fActiveName: state.fActive && state.fActive.name,
            pActiveIndex: (() => {
                const arr = state.playerParty;
                if (!arr || !state.pActive) return 0;
                const i = arr.indexOf(state.pActive);
                return i >= 0 ? i : 0;
            })(),
            fActiveIndex: (() => {
                const arr = state.foeParty;
                if (!arr || !state.fActive) return 0;
                const i = arr.indexOf(state.fActive);
                return i >= 0 ? i : 0;
            })(),
            revealedFoe: revealed,
            revealedHost: [...(state.revealedHost || [])],
            score: state.score,
            pendingEoT: !!state.pendingEoT,
            residualPhaseComplete: !!state.residualPhaseComplete,
            currentPlayer: (state.currentPlayer === 2 ? 2 : 1)
        };
        if (state.battleEngine === 'showdown') {
            snap.battleEngine = 'showdown';
            snap.engineProtocol = ENGINE_PROTOCOL;
            snap.nativeRequests = state.nativeRequests || [null, null];
            snap.nativeWinner = state.nativeWinner ?? null;
            snap.onlineNativeRevision = state._onlineNativeRevision;
            snap.onlineNativeRound = state._onlineNativeRound;
        }
        return JSON.stringify(snap);
    }

    function applyBattleSnapshot(state, jsonStr) {
        let o;
        try {
            o = JSON.parse(jsonStr);
        } catch (e) {
            console.warn('[OnlinePvP] applyBattleSnapshot invalid JSON', e);
            return false;
        }
        if (!o || typeof o !== 'object') return false;
        if (o.battleEngine === 'showdown' &&
            (o.engineProtocol !== ENGINE_PROTOCOL || !Array.isArray(o.nativeRequests) || o.nativeRequests.length !== 2)) {
            return false;
        }
        state.battleEngine = o.battleEngine === 'showdown' ? 'showdown' : undefined;
        state.nativeRequests = state.battleEngine === 'showdown' ? o.nativeRequests : null;
        state.nativeWinner = state.battleEngine === 'showdown' ? o.nativeWinner : null;
        state._onlineNativeRevision = o.onlineNativeRevision;
        state._onlineNativeRound = o.onlineNativeRound;
        state.turnNumber = o.turnNumber;
        state.isOver = o.isOver;
        state.isLocked = o.isLocked;
        state.weather = o.weather;
        state.weatherTurns = o.weatherTurns;
        state.terrain = o.terrain;
        state.terrainTurns = o.terrainTurns;
        state.trickRoom = o.trickRoom;
        state.gravity = o.gravity;
        state.magicRoom = o.magicRoom;
        state.wonderRoom = o.wonderRoom;
        state.pSide = o.pSide;
        state.fSide = o.fSide;
        state.usedMega = o.usedMega; state.usedZ = o.usedZ; state.usedDyna = o.usedDyna; state.usedTera = o.usedTera;
        state.fUsedMega = o.fUsedMega; state.fUsedZ = o.fUsedZ; state.fUsedDyna = o.fUsedDyna; state.fUsedTera = o.fUsedTera;
        state.p1GimmickIntent = o.p1GimmickIntent;
        state.p2GimmickIntent = o.p2GimmickIntent;
        state.playerParty = o.playerParty;
        state.foeParty = o.foeParty;
        const pp = state.playerParty || [];
        const fp = state.foeParty || [];
        const pi = typeof o.pActiveIndex === 'number' ? o.pActiveIndex : -1;
        const fi = typeof o.fActiveIndex === 'number' ? o.fActiveIndex : -1;
        if (pi >= 0 && pi < pp.length) state.pActive = pp[pi];
        else state.pActive = pp.find((m) => m && m.name === o.pActiveName) || pp[0];
        if (fi >= 0 && fi < fp.length) state.fActive = fp[fi];
        else state.fActive = fp.find((m) => m && m.name === o.fActiveName) || fp[0];
        state.revealedFoe = new Set(o.revealedFoe || []);
        if (Array.isArray(o.revealedHost)) state.revealedHost = new Set(o.revealedHost);
        state.score = o.score || 0;
        state.pendingEoT = !!o.pendingEoT;
        state.residualPhaseComplete = !!o.residualPhaseComplete;
        state.p1Action = null;
        state.p2Action = null;
        state.currentPlayer = (typeof o.currentPlayer === 'number' && o.currentPlayer === 2) ? 2 : 1;
        return true;
    }

    function simpleHash(str) {
        let h = 5381;
        for (let i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
        return (h >>> 0).toString(16);
    }

    function captureBattleLogHtml() {
        try {
            const el = global.document && global.document.getElementById('battle-log');
            return el ? el.innerHTML : '';
        } catch (e) {
            return '';
        }
    }

    // Sanitize HTML coming off the wire before injecting into the local battle log.
    // The server-side RLS lets any client with the room id update the `data` jsonb,
    // and the legacy `battle_log_html` field was originally set to innerHTML raw —
    // a peer that flips a single character of html could inject script into the
    // host's DOM. We block the common script-injection vectors below; legitimate
    // battle-log content is plain text + <br> + a small set of <span class="...">.
    // Allowlist sanitizer (replaces the old denylist of regex strips). The
    // legitimate battle log is plain text + <br> + a small set of
    // <span class="..."> / <div class="..."> / <b>/<i>/<strong>/<em>. We parse
    // the untrusted HTML into an INERT <template> (its content is a detached
    // DocumentFragment — scripts never run and <img>/<source> never fetch, so
    // even building the tree can't fire an onerror payload), then walk it and
    // keep only allowlisted tags, dropping every attribute except a class whose
    // value is a safe token list. Anything else collapses to its text content.
    const _LOG_ALLOWED_TAGS = { BR: 1, SPAN: 1, DIV: 1, B: 1, I: 1, STRONG: 1, EM: 1, SMALL: 1 };
    // Disallowed elements normally collapse to their plain text so a stray
    // formatting tag still shows its words. These carry script/style/markup as
    // their text content, so drop them (and their whole subtree) entirely
    // rather than surfacing that text in the battle log.
    const _LOG_DROP_SUBTREE = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, NOSCRIPT: 1, TEMPLATE: 1, LINK: 1, META: 1, TITLE: 1, HEAD: 1, SVG: 1, MATH: 1 };
    const _LOG_CLASS_RE = /^[\w \-]{0,160}$/;
    function sanitizeBattleLogHtml(raw) {
        if (typeof raw !== 'string') return '';
        const doc = global.document;
        // No DOM (defensive / non-browser): strip every tag, keep text.
        if (!doc || typeof doc.createElement !== 'function') {
            return raw.replace(/<[^>]*>/g, '');
        }
        let tpl;
        try { tpl = doc.createElement('template'); tpl.innerHTML = raw; }
        catch (e) { return raw.replace(/<[^>]*>/g, ''); }
        const root = tpl.content || tpl;
        const walk = (node) => {
            const kids = Array.prototype.slice.call(node.childNodes || []);
            for (const child of kids) {
                if (child.nodeType === 3) continue; // text node — safe
                if (child.nodeType === 1) {
                    if (!_LOG_ALLOWED_TAGS[child.tagName]) {
                        if (_LOG_DROP_SUBTREE[child.tagName]) {
                            // Dangerous container → drop the element and its subtree.
                            node.removeChild(child);
                        } else {
                            // Disallowed but benign → replace with its plain text.
                            node.replaceChild(doc.createTextNode(child.textContent || ''), child);
                        }
                        continue;
                    }
                    for (const attr of Array.prototype.slice.call(child.attributes || [])) {
                        const name = (attr.name || '').toLowerCase();
                        if (name === 'class' && _LOG_CLASS_RE.test(attr.value || '')) continue;
                        child.removeAttribute(attr.name);
                    }
                    walk(child);
                } else {
                    // Comments, processing instructions, etc. → drop entirely.
                    node.removeChild(child);
                }
            }
        };
        try { walk(root); } catch (e) { return raw.replace(/<[^>]*>/g, ''); }
        return tpl.innerHTML !== undefined ? tpl.innerHTML : (root.innerHTML || '');
    }

    function applyBattleLogHtml(html) {
        if (html === undefined || html === null) return;
        try {
            const el = global.document && global.document.getElementById('battle-log');
            if (!el) return;
            el.innerHTML = sanitizeBattleLogHtml(typeof html === 'string' ? html : '');
            el.scrollTop = el.scrollHeight;
        } catch (e) { console.debug('[OnlinePvP] applyBattleLogHtml swallowed', e); }
    }

    async function reportWinIfConfigured(winnerIsP1) {
        const sb = getClient();
        if (!sb || !roomId) return;
        try {
            const n = (global.localStorage.getItem(STORAGE_KEY) || '').trim() || 'Trainer';
            const { data: row, error: rowErr } = await sb.from('pvp_rooms').select('data').eq('id', roomId).maybeSingle();
            if (rowErr) {
                console.warn('[OnlinePvP] leaderboard room fetch', rowErr);
                return;
            }
            const d = row && row.data ? row.data : {};
            const winnerName = winnerIsP1 ? (d.host_display_name || n) : (d.guest_display_name || n);
            if (!winnerName) return;
            const { error: rpcErr } = await sb.rpc('increment_pvp_leaderboard_win', { p_name: winnerName });
            if (rpcErr) {
                console.warn('[OnlinePvP] leaderboard increment (run migration 003 if missing)', rpcErr);
            }
        } catch (e) {
            console.warn('[OnlinePvP] leaderboard skip', e);
        }
    }

    const OnlineBattle = {
        isActive() {
            return !!roomId && !!role;
        },
        isHost() {
            return role === 1;
        },
        isSettlingTurn() {
            return role === 1 && (hostResolving || !!hostPendingPublication);
        },
        getDeparture() { return roomDeparture; },

        requestDeparture() {
            if (roomDeparture || !this.isActive()) return Promise.resolve(true);
            if (departureRequest) return departureRequest;
            const sb = getClient();
            const id = roomId;
            const token = roomToken;
            const player = role;
            const controller = new AbortController();
            const timeout = global.setTimeout(() => controller.abort(), 8000);
            const signal = controller.signal;
            const readHead = () => awaitRoomRequest(sb.from('pvp_rooms').select('data').eq('id', id).single(), signal);
            const op = (async () => {
                try {
                    const { data: row, error } = await readHead();
                    if (!inRoom(id, token)) return false;
                    if (error || !row?.data) throw error || new Error('Room is unavailable');
                    const room = row.data;
                    if (readDeparture(room)) {
                        void this._onRemoteRow(row);
                        return true;
                    }
                    if (completedMatch(room)) {
                        void this._onRemoteRow(row);
                        return true;
                    }
                    const round = room.round_number || 1;
                    const phase = room.phase === 'battle' ? 'battle' :
                        (room.phase === 'done' || round > 1) ? 'between-rounds' : 'draft';
                    const departure = { phase, round, afterSeq: room.seq, p1Wins: room.p1_wins || 0, p2Wins: room.p2_wins || 0 };
                    const saved = await this._pushDataImpl({
                        [departureKey(player)]: departure,
                        phase: 'done',
                        draft_deadline_iso: null,
                        battle_turn_deadline_iso: null,
                        p1_wins: departure.p1Wins + (phase === 'battle' && player === 2 ? 1 : 0),
                        p2_wins: departure.p2Wins + (phase === 'battle' && player === 1 ? 1 : 0),
                    }, undefined, signal);
                    return inRoom(id, token) && !!readDeparture(saved);
                } catch (error) {
                    if (!inRoom(id, token)) return false;
                    try {
                        const { data: row } = await readHead();
                        if (inRoom(id, token) && readDeparture(row?.data)) {
                            void this._onRemoteRow(row);
                            return true;
                        }
                    } catch { /* The next request can retry the room head. */ }
                    if (roomDeparture) return true;
                    console.warn('[OnlinePvP] depart room', error);
                    return false;
                }
            })();
            departureRequest = op.finally(() => {
                global.clearTimeout(timeout);
                if (inRoom(id, token)) departureRequest = null;
            });
            return departureRequest;
        },

        canUseNativeBattle() {
            return nativeRoomReady;
        },
        applyNativeChoiceState(state, room) {
            const battle = room.battle;
            if (state.battleEngine !== 'showdown' || battle?.engine !== 'showdown' || state.isOver ||
                state._onlineNativeRevision !== battle.pending_turn || state._onlineNativeRound !== (room.round_number || 1)) return;
            const next = [1, 2].find(player => nativeRequest(state, player) && !readNativeChoice(room, player)) || 0;
            if (next === state.currentPlayer) return;
            state.currentPlayer = next;
            global.refreshNativeBattleUi?.();
            global.syncBattleActiveHighlight?.();
        },
        getRole() {
            return role;
        },
        getCode() {
            return roomCode;
        },
        myTurn(state) {
            if (!this.isActive() || !state || state.mode !== 'pvp') return true;
            if (roomDeparture || departureRequest) return false;
            const cp = state.currentPlayer;
            if (state.battleEngine === 'showdown') return cp === role && !!nativeRequest(state, role);
            return (cp === 1 && role === 1) || (cp === 2 && role === 2);
        },
        waitingOnOpponent(state) {
            return this.isActive() && state && state.mode === 'pvp' && !this.myTurn(state) && !state.isLocked;
        },

        // Lazily inject the Supabase UMD bundle. Returns Promise<boolean> (true once
        // global.supabase.createClient is available). Shared by rooms and leaderboard.
        ensureSdk() {
            if (typeof global.supabase?.createClient === 'function') return Promise.resolve(true);
            if (_sdkLoadPromise) return _sdkLoadPromise;
            const doc = global.document;
            if (!doc?.head) return Promise.resolve(false);
            _sdkLoadPromise = new Promise(resolve => {
                const script = doc.createElement('script');
                script.src = SUPABASE_SDK_URL;
                script.async = true;
                const timeout = global.setTimeout(() => finish(false), 10000);
                function finish(ok) {
                    global.clearTimeout(timeout);
                    script.onload = null;
                    script.onerror = null;
                    if (!ok) script.remove();
                    resolve(ok);
                }
                script.onload = () => finish(typeof global.supabase?.createClient === 'function');
                script.onerror = () => finish(false);
                try {
                    doc.head.appendChild(script);
                } catch (_) {
                    finish(false);
                }
            }).finally(() => { _sdkLoadPromise = null; });
            return _sdkLoadPromise;
        },

        async getServiceClient() {
            if (!configured()) throw new Error('The online service is unavailable.');
            if (!await this.ensureSdk()) throw new Error('Could not load online services. Check your connection and try again.');
            return getClient();
        },

        applyHostMatchOptions(settings) {
            const sb = getClient();
            if (!sb || !roomId) return;
            const id = roomId;
            const token = roomToken;
            sb.from('pvp_rooms').select('data').eq('id', id).maybeSingle().then(({ data: row, error }) => {
                if (!inRoom(id, token)) return;
                if (error) {
                    console.warn('[OnlinePvP] applyHostMatchOptions', error);
                    return;
                }
                const d = row && row.data ? row.data : {};
                if (d.match_options) applyMatchOptionsToSettings(d.match_options, settings);
            }).catch((e) => console.warn('[OnlinePvP] applyHostMatchOptions', e));
        },

        async createRoom(matchOptions, enabledGens, poolPayload, signal) {
            const sb = getClient();
            if (!sb) throw new Error('Supabase not configured');
            const eg = (enabledGens && enabledGens.length)
                ? [...new Set(enabledGens)].filter((g) => g >= 1 && g <= 9).sort((a, b) => a - b)
                : [1, 2, 3, 4, 5, 6, 7, 8, 9];
            const minGen = Math.min(...eg);
            const maxGen = Math.max(...eg);
            const hostName = (global.localStorage.getItem(STORAGE_KEY) || '').trim() || 'Host';
            const seq = 1;
            const data = {
                seq,
                phase: 'draft',
                host_engine_protocol: ENGINE_PROTOCOL,
                match_options: matchOptions,
                enabledGens: eg,
                minGen,
                maxGen,
                host_display_name: hostName,
                guest_display_name: null,
                p1_pool: (poolPayload && poolPayload.p1_pool != null) ? poolPayload.p1_pool : [],
                p2_pool: (poolPayload && poolPayload.p2_pool != null) ? poolPayload.p2_pool : [],
                p1_draft: [],
                p2_draft: [],
                draft_turn: 1,
                guest_joined: false,
                draft_deadline_iso: null,
                battle_turn_deadline_iso: null,
                p1_wins: 0,
                p2_wins: 0,
                round_number: 1,
                battle: {
                    pending_turn: 1,
                    p1_pick: null,
                    p2_pick: null,
                    p1_gimmick: null,
                    p2_gimmick: null,
                    resolved_turn: 0,
                    state_blob: null,
                    state_hash: null
                }
            };
            // Mint the room via try_create_pvp_room RPC. The RPC generates
            // the host_token server-side and embeds it in `data` so the host
            // can prove ownership for subsequent pvp_push_data calls. Pre-fix
            // (migration 004 / direct INSERT) any anon client with the room
            // id could clobber the row's `data` jsonb. Retry on duplicate_code
            // matches the pre-fix collision behavior.
            let rpcRes = null;
            let code;
            for (let attempt = 0; attempt < 8; attempt++) {
                code = randomCode();
                const { data: r, error: rpcErr } = await awaitRoomRequest(
                    sb.rpc('try_create_pvp_room', { p_code: code, p_data: data }), signal);
                if (rpcErr) {
                    console.warn('[OnlinePvP] create room', rpcErr);
                    throw new Error('Could not create the room. Check your connection and try again.');
                }
                if (r && r.ok) { rpcRes = r; break; }
                if (r?.error === 'duplicate_code') continue;
                console.warn('[OnlinePvP] create room rejected', r?.error);
                throw new Error('Could not create the room. Try again.');
            }
            if (!rpcRes) throw new Error('Could not get a room code. Try again.');
            roomId = rpcRes.id;
            roomCode = code;
            roomToken = rpcRes.host_token;
            role = 1;
            nativeRoomReady = false;
            lastRemoteSeq = seq;
            this._subscribe();
            return { roomId, code: roomCode };
        },

        async joinRoom(code, guestName, signal) {
            const sb = getClient();
            if (!sb) throw joinRoomError('not_configured');
            const r = await fetchRoomByCode(code, signal);
            if (r.error) throw joinRoomError(r.error);
            const prev = r.room.data || {};
            const retry = pendingGuestJoin?.roomId === r.room.id;
            if (readDeparture(prev)) {
                if (retry) pendingGuestJoin = null;
                throw joinRoomError('closed');
            }
            if (prev.guest_joined && !retry) throw joinRoomError('full');
            const nm = (guestName || '').trim() || 'Guest';
            global.localStorage.setItem(STORAGE_KEY, nm);
            const reservation = retry ? pendingGuestJoin : { roomId: r.room.id, token: randomGuestToken() };
            pendingGuestJoin = reservation;
            const args = { p_room_id: r.room.id, p_guest_name: nm };
            const existingV2Request = reservation.v2MayHaveCommitted;
            reservation.v2MayHaveCommitted = true;
            let legacy = false;
            let { data: jr, error: jrErr } = await awaitRoomRequest(
                sb.rpc('try_join_pvp_room_v2', { ...args, p_guest_token: reservation.token }), signal);
            if (jrErr?.code === 'PGRST202') {
                reservation.v2MayHaveCommitted = existingV2Request;
                if (!existingV2Request) {
                    if (prev.guest_joined) throw joinRoomError('full');
                    legacy = true;
                    ({ data: jr, error: jrErr } = await awaitRoomRequest(sb.rpc('try_join_pvp_room', args), signal));
                }
            }
            if (jrErr) {
                console.warn('[OnlinePvP] join room', jrErr);
                throw joinRoomError('join_failed');
            }
            if (!jr || !jr.ok) {
                if (jr?.error && pendingGuestJoin === reservation) pendingGuestJoin = null;
                throw joinRoomError(jr?.error || 'join_failed');
            }
            if (typeof jr.guest_token !== 'string' || !jr.guest_token ||
                (!legacy && jr.guest_token !== reservation.token)) throw new Error('Could not confirm the guest seat. Try again.');
            const token = jr.guest_token;
            let joined = { ...r.room, data: jr.data || prev };
            const requireCurrentJoin = () => {
                if (signal?.aborted || pendingGuestJoin !== reservation) throw new Error('The room request timed out. Check your connection and try again.');
                if (readDeparture(joined.data)) {
                    pendingGuestJoin = null;
                    throw joinRoomError('closed');
                }
            };
            requireCurrentJoin();
            if (!supportsNativeEngine(joined.data) && prev.host_engine_protocol === ENGINE_PROTOCOL) {
                try {
                    const { data: handshake, error } = await awaitRoomRequest(sb.rpc('pvp_push_data', {
                        p_room_id: r.room.id, p_token: token, p_patch: { guest_engine_protocol: ENGINE_PROTOCOL },
                    }), signal);
                    if (error || !handshake?.ok) throw error || new Error('Could not negotiate the room engine.');
                    if (handshake.data) joined = { ...joined, data: handshake.data };
                } catch (error) {
                    // The join succeeded even if the optional handshake did not.
                    console.warn('[OnlinePvP] engine negotiation', error);
                }
            }
            requireCurrentJoin();
            try {
                const { data: rowFresh, error: freshErr } = await awaitRoomRequest(
                    sb.from('pvp_rooms').select('id, code, data, updated_at').eq('id', r.room.id).single(), signal);
                if (freshErr) console.warn('[OnlinePvP] joinRoom refresh', freshErr);
                if (rowFresh && (rowFresh.data?.seq || 0) >= (joined.data.seq || 0)) joined = rowFresh;
            } catch (error) {
                console.warn('[OnlinePvP] joinRoom refresh', error);
            }
            requireCurrentJoin();
            roomId = r.room.id;
            roomCode = r.room.code;
            role = 2;
            roomToken = jr.guest_token;
            nativeRoomReady = supportsNativeEngine(joined.data);
            lastRemoteSeq = joined.data.seq ?? lastRemoteSeq;
            pendingGuestJoin = null;
            this._subscribe();
            return joined;
        },

        async pushDraftState(state, extraTopLevel) {
            const patch = {
                phase: 'draft',
                p1_pool: draftRows(state.p1Pool),
                p2_pool: draftRows(state.p2Pool),
                p1_draft: draftRows(state.p1Draft),
                p2_draft: draftRows(state.p2Draft),
                draft_turn: state.draftTurn
            };
            if (extraTopLevel && typeof extraTopLevel === 'object') {
                Object.assign(patch, extraTopLevel);
            }
            await this.pushData(patch);
        },

        isDraftWritePending() {
            return pendingDraftWrite !== null;
        },

        async commitDraftSide(player, pool, draft) {
            if (pendingDraftWrite || ![1, 2].includes(player) || (player !== role && role !== 1)) return false;
            const id = roomId;
            const token = roomToken;
            const field = `p${player}_draft`;
            const write = { field, picks: draft.map(row => row.name) };
            pendingDraftWrite = write;
            try {
                // Both seats may pick at the same time. Only publish the side being edited.
                const saved = await this.pushData({ [`p${player}_pool`]: draftRows(pool), [field]: draftRows(draft) });
                if (!inRoom(id, token)) return false;
                // Apply the full merged RPC receipt through the same ordering gate as Realtime.
                if (Number.isSafeInteger(saved?.seq) && saved.seq > 0 && typeof saved.phase === 'string' &&
                    ['p1_pool', 'p2_pool', 'p1_draft', 'p2_draft'].every(key => Array.isArray(saved[key]))) {
                    await this._onRemoteRow({ data: saved });
                    if (pendingDraftWrite === write && lastRemoteSeq >= saved.seq) pendingDraftWrite = null;
                }
                if (pendingDraftWrite === write) await this._resyncFromHead();
                return inRoom(id, token);
            } catch (error) {
                if (pendingDraftWrite === write) pendingDraftWrite = null;
                console.warn('[OnlinePvP] draft save', error);
                global.showToast?.('Your draft change could not be saved. Try again.');
                return false;
            }
        },

        async refreshDraftDeadlineOnly() {
            const preset = global.__onlineMatchTimerPreset || 'none';
            if (!this.isHost()) return;
            if (preset === 'none') {
                await this.pushData({ draft_deadline_iso: null });
                return;
            }
            const sec = preset === 'fast' ? 30 : 60;
            await this.pushData({ draft_deadline_iso: new Date(Date.now() + sec * 1000).toISOString() });
        },

        _subscribe() {
            const sb = getClient();
            if (!sb || !roomId) return;
            if (channel) {
                try { sb.removeChannel(channel); } catch (e) { /* best-effort cleanup */ }
                channel = null;
            }
            const subscribedRoom = roomId;
            const subscribedToken = roomToken;
            channel = sb.channel('room-' + roomId)
                .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pvp_rooms', filter: 'id=eq.' + roomId }, (payload) => {
                    if (inRoom(subscribedRoom, subscribedToken)) this._onRemoteRow(payload.new);
                })
                .subscribe((status, err) => {
                    if (!inRoom(subscribedRoom, subscribedToken)) return;
                    if (status === 'SUBSCRIBED') {
                        // A guest can join before the first subscription opens.
                        // Read head after opening the stream so either path sees
                        // every update across the initial connect or reconnect.
                        void this._resyncFromHead();
                        return;
                    }
                    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                        console.warn('[OnlinePvP] Realtime', status, err && err.message ? err.message : err);
                    }
                });
        },

        // One-shot catch-up read used after a Realtime subscription. Feeds the current
        // row through the normal _onRemoteRow path, which is seq-gated and therefore
        // a no-op if we never actually fell behind.
        async _resyncFromHead() {
            const sb = getClient();
            if (!sb || !roomId) return;
            const id = roomId;
            const token = roomToken;
            try {
                const { data: row, error } = await sb.from('pvp_rooms').select('id, code, data, updated_at').eq('id', id).single();
                if (!inRoom(id, token)) return;
                if (error || !row) { console.warn('[OnlinePvP] resync fetch', error); return; }
                if (readDeparture(row.data)) return this._onRemoteRow(row);
                if (hostPendingPublication) {
                    const alreadyPublished = (row.data?.battle?.resolved_turn || 0) >= hostPendingPublication.patch.battle.resolved_turn;
                    await this._publishHostTurn(row.data);
                    if (!alreadyPublished) return; // do not apply the pre-publication row over the local turn
                }
                if (!inRoom(id, token)) return;
                this._onRemoteRow(row);
            } catch (e) {
                console.warn('[OnlinePvP] resync', e);
            }
        },

        dispose() {
            if (guestRules) Object.assign(guestRules.settings, guestRules.local);
            guestRules = null;
            const sb = getClient();
            if (channel && sb) {
                try { sb.removeChannel(channel); } catch (e) { /* best-effort cleanup */ }
            }
            channel = null;
            // removeChannel only unsubscribes the room channel — the cached client's
            // underlying Realtime websocket (and its heartbeat) stays open for the whole
            // session otherwise, leaking a live connection per match. Tear the socket down
            // and drop the cached client so the next room create/join builds a fresh one.
            try {
                if (sb) {
                    if (typeof sb.removeAllChannels === 'function') sb.removeAllChannels();
                    if (sb.realtime && typeof sb.realtime.disconnect === 'function') sb.realtime.disconnect();
                }
            } catch (e) { /* best-effort cleanup */ }
            client = null;
            roomId = null;
            roomCode = null;
            role = null;
            roomToken = null;
            lastRemoteSeq = 0;
            pendingDraftWrite = null;
            roomDeparture = null;
            roomDepartureSeq = 0;
            departureRequest = null;
            pushDataQueue = Promise.resolve();
            remoteRowQueue = Promise.resolve();
            nativeRoomReady = false;
            hostResolving = false;
            hostLastResolvedTurn = 0;
            if (hostPublicationTimer !== null) global.clearTimeout(hostPublicationTimer);
            hostPublicationTimer = null;
            hostPendingPublication = null;
            try {
                global.__hostOnlineBattleStarted = false;
                global.__guestLastResolved = 0;
                global.__guestBattleStartApplied = false;
                global.__onlineGuestJoined = false;
                global.__onlineHostDraftDeadlinePrimed = false;
                global.__onlineP1Wins = 0;
                global.__onlineP2Wins = 0;
                global.__onlineRoundNumber = 1;
                global.__onlineMatchFormat = 1;
                global.__onlineGuestRematchApplied = 0;
                global.__onlineHostName = null;
                global.__onlineGuestName = null;
                if (typeof global.clearOnlinePvPTimers === 'function') global.clearOnlinePvPTimers();
            } catch (e) { console.debug('[OnlinePvP] dispose reset swallowed', e); }
        },

        pushData(patch, existingData) {
            const sb = getClient();
            if (!sb || !roomId) return Promise.resolve();
            const id = roomId;
            const token = roomToken;
            const op = pushDataQueue.then(() => inRoom(id, token) && !roomDeparture && this._pushDataImpl(patch, existingData));
            pushDataQueue = op.catch((e) => {
                console.warn('[OnlinePvP] pushData queue', e);
            });
            return op;
        },

        async _pushDataImpl(patch, _existingData, signal) {
            const sb = getClient();
            if (!sb || !roomId) return;
            if (!roomToken) {
                console.warn('[OnlinePvP] pushData: no roomToken — refusing to write');
                throw new Error('pushData: no roomToken');
            }
            // Server-side merge + seq increment + token validation via the
            // pvp_push_data RPC (migration 005). The `existingData` argument
            // is no longer used — server reads cur state with `for update`
            // lock so seq advances atomically even under concurrent writes.
            // Surface the write failure upstream so callers .catch can show
            // UI; pre-fix the queue advanced as if the write succeeded and
            // local state diverged from Supabase.
            const { data: result, error: rpcErr } = await awaitRoomRequest(sb.rpc('pvp_push_data', {
                p_room_id: roomId,
                p_token: roomToken,
                p_patch: patch,
            }), signal);
            if (rpcErr) {
                console.warn('[OnlinePvP] pushData RPC failed', rpcErr);
                throw rpcErr;
            }
            if (!result || !result.ok) {
                const err = (result && result.error) || 'unknown';
                console.warn('[OnlinePvP] pushData RPC rejected:', err);
                throw new Error('pvp_push_data: ' + err);
            }
            const committed = result.data;
            if (readDeparture(committed)) void this._onRemoteRow({ data: committed });
            return committed;
        },

        _onRemoteRow(newRow) {
            if (!newRow) return;
            const id = roomId;
            const token = roomToken;
            const departure = readDeparture(newRow.data);
            if (departure && newRow.data.seq > roomDepartureSeq) {
                roomDepartureSeq = newRow.data.seq;
                roomDeparture = departure;
                hostPendingPublication = null;
                if (hostPublicationTimer !== null) global.clearTimeout(hostPublicationTimer);
                hostPublicationTimer = null;
            }
            remoteRowQueue = remoteRowQueue
                .then(async () => {
                    if (!inRoom(id, token)) return;
                    const d = withNativeChoices(newRow.data || {});
                    const incoming = d.seq || 0;
                    if (incoming <= lastRemoteSeq) return;
                    if (pendingDraftWrite) {
                        const { field, picks } = pendingDraftWrite;
                        const saved = d[field];
                        if (d.phase !== 'draft' || (saved?.length === picks.length &&
                            picks.every((name, index) => saved[index]?.name === name))) pendingDraftWrite = null;
                    }
                    nativeRoomReady = supportsNativeEngine(d);
                    if (typeof global.onOnlineRoomData === 'function') {
                        // Race the handler against a 10s timeout so a hung
                        // promise from the UI layer can't freeze every future
                        // remote update. Also: do NOT bump lastRemoteSeq until
                        // the handler succeeds; pre-fix a thrown handler
                        // permanently skipped the sequence number.
                        if (roomDeparture && !departure) return;
                        const handlerP = Promise.resolve(global.onOnlineRoomData(d, { role, roomCode, departure: roomDeparture }));
                        let timeout;
                        const timeoutP = new Promise((_, rej) => {
                            timeout = global.setTimeout(() => rej(new Error('onOnlineRoomData timeout')), 10000);
                        });
                        try { await Promise.race([handlerP, timeoutP]); }
                        finally { global.clearTimeout(timeout); }
                    }
                    if (inRoom(id, token)) lastRemoteSeq = incoming || lastRemoteSeq + 1;
                })
                .catch((e) => console.warn('[OnlinePvP] onOnlineRoomData', e));
            return remoteRowQueue;
        },

        // Re-open the command menu and tell the player their move didn't send, so a
        // failed pre-write read or push doesn't leave them frozen with a hidden menu
        // and a turn that was "spent" locally but never reached the opponent.
        _restoreTurnUiAfterSendFailure() {
            try {
                if (typeof global.logMsg === 'function') {
                    global.logMsg("Couldn't send your move — connection issue. Try again.", 'info');
                }
                const moveMenu = global.document && global.document.getElementById('move-menu');
                const cmdMenu = global.document && global.document.getElementById('command-menu');
                if (moveMenu) moveMenu.classList.add('hidden');
                if (cmdMenu) cmdMenu.classList.remove('hidden');
                try { global.syncBattleActiveHighlight(); } catch (e) { /* optional UI hook */ }
            } catch (e) { /* best-effort UI restore */ }
        },

        async handleSelectDraft(state, settings, draftItem, selectDraftLocal, player = role) {
            if (global.__onlineGuestJoined) {
                const pool = state[`p${player}Pool`];
                const draft = state[`p${player}Draft`];
                if (!pool?.includes(draftItem) || draft?.length >= settings.partySize) return false;
                return this.commitDraftSide(player, pool.filter(row => row !== draftItem), [...draft, draftItem]);
            }
            selectDraftLocal(draftItem);
            await this.pushDraftState(state);
            return true;
        },

        async _handleNativePvPTurn(state, action) {
            if (!this.myTurn(state) || state.isOver || state.isLocked || !state._onlineNativeRevision) return;
            const id = roomId;
            const token = roomToken;
            const player = role;
            const revision = state._onlineNativeRevision;
            const round = state._onlineNativeRound;
            if (player === 1 && hostPendingPublication && !await this._publishHostTurn()) {
                if (inRoom(id, token)) global.refreshNativeBattleUi?.();
                return;
            }
            if (!inRoom(id, token) || !this.myTurn(state) || revision !== state._onlineNativeRevision ||
                round !== state._onlineNativeRound) return;
            const next = player === 1 && nativeRequest(state, 2) ? 2 : 0;
            const choice = {
                revision,
                round,
                action: encodeAction(action),
                gimmick: deepClone((player === 1 ? state.p1GimmickIntent : state.p2GimmickIntent) || null)
            };
            state.currentPlayer = next;
            const stillPicking = () => inRoom(id, token) && state._onlineNativeRevision === revision &&
                state._onlineNativeRound === round && state.currentPlayer === next;
            try {
                const { data: row, error } = await getClient().from('pvp_rooms').select('data').eq('id', id).single();
                if (!stillPicking()) return;
                if (error || !row?.data) throw error || new Error('Room is unavailable');
                const room = row.data;
                if (room.battle?.engine !== 'showdown' || room.battle.pending_turn !== revision ||
                    (room.round_number || 1) !== round) {
                    state.currentPlayer = player;
                    this._onRemoteRow(row);
                    return;
                }
                if (!readNativeChoice(room, player)) {
                    const patch = { [nativeChoiceKey(player)]: choice };
                    if (next === 2) {
                        patch.battle_turn_deadline_iso = global.computeOnlineBattleTurnDeadlineIso?.(state) || null;
                    }
                    await this.pushData(patch);
                }
                if (stillPicking()) {
                    const moveMenu = global.document?.getElementById('move-menu');
                    const cmdMenu = global.document?.getElementById('command-menu');
                    moveMenu?.classList.add('hidden');
                    cmdMenu?.classList.remove('hidden');
                    global.refreshNativeBattleUi?.();
                    global.syncBattleActiveHighlight?.();
                }
            } catch (error) {
                if (!stillPicking()) return;
                state.currentPlayer = player;
                this._restoreTurnUiAfterSendFailure();
                global.refreshNativeBattleUi?.();
                console.warn('[OnlinePvP] native choice', error);
            }
        },

        async handlePvPPlayTurn(state, action, settings) {
            const sb = getClient();
            if (!sb || !roomId || roomDeparture || departureRequest) return;
            if (state.battleEngine === 'showdown') return this._handleNativePvPTurn(state, action);
            const id = roomId;
            const token = roomToken;
            const myR = role;
            if (myR === 1 && hostPendingPublication && !await this._publishHostTurn()) {
                if (inRoom(id, token)) this._restoreTurnUiAfterSendFailure();
                return;
            }
            if (!inRoom(id, token)) return;
            const cp = state.currentPlayer;
            if (cp === 1 && myR !== 1) return;
            if (cp === 2 && myR !== 2) return;

            const g1 = state.p1GimmickIntent ? deepClone(state.p1GimmickIntent) : null;
            const g2 = state.p2GimmickIntent ? deepClone(state.p2GimmickIntent) : null;

            if (cp === 1) {
                const prevAction = state.p1Action;
                const prevPlayer = state.currentPlayer;
                state.p1Action = action;
                state.currentPlayer = 2;
                const { data: row, error: rowErr } = await sb.from('pvp_rooms').select('data').eq('id', id).single();
                if (!inRoom(id, token)) return;
                if (rowErr || !row || row.data == null) {
                    // Roll the local turn back so the player can retry instead of being
                    // stranded mid-turn with nothing sent to the opponent.
                    state.p1Action = prevAction;
                    state.currentPlayer = prevPlayer;
                    this._restoreTurnUiAfterSendFailure();
                    console.warn('[OnlinePvP] handlePvPPlayTurn (P1) fetch', rowErr);
                    return;
                }
                const prev = row.data;
                const battle = Object.assign({}, prev.battle || {}, {
                    p1_pick: encodeAction(action),
                    p1_gimmick: g1,
                    p2_pick: prev.battle && prev.battle.p2_pick,
                    p2_gimmick: prev.battle && prev.battle.p2_gimmick
                });
                const deadlineIso = typeof global.computeOnlineBattleTurnDeadlineIso === 'function' ? global.computeOnlineBattleTurnDeadlineIso(state) : null;
                try {
                    await this.pushData({ battle, battle_turn_deadline_iso: deadlineIso }, prev);
                } catch (e) {
                    if (!inRoom(id, token)) return;
                    state.p1Action = prevAction;
                    state.currentPlayer = prevPlayer;
                    this._restoreTurnUiAfterSendFailure();
                    console.warn('[OnlinePvP] handlePvPPlayTurn (P1) push', e);
                    return;
                }
                if (!inRoom(id, token)) return;
                if (typeof global.logMsg === 'function') global.logMsg("Waiting for opponent…", 'info');
                const moveMenu = global.document && global.document.getElementById('move-menu');
                const cmdMenu = global.document && global.document.getElementById('command-menu');
                if (moveMenu) moveMenu.classList.add('hidden');
                if (cmdMenu) cmdMenu.classList.remove('hidden');
                try { global.syncBattleActiveHighlight(); } catch (e) { /* optional UI hook */ }
                return;
            }

            const prevAction2 = state.p2Action;
            const prevPlayer2 = state.currentPlayer;
            state.p2Action = action;
            state.currentPlayer = 1;
            const { data: row2, error: row2Err } = await sb.from('pvp_rooms').select('data').eq('id', id).single();
            if (!inRoom(id, token)) return;
            if (row2Err || !row2 || row2.data == null) {
                state.p2Action = prevAction2;
                state.currentPlayer = prevPlayer2;
                this._restoreTurnUiAfterSendFailure();
                console.warn('[OnlinePvP] handlePvPPlayTurn (P2) fetch', row2Err);
                return;
            }
            const prev = row2.data;
            const battle = Object.assign({}, prev.battle || {}, {
                p2_pick: encodeAction(action),
                p2_gimmick: g2,
                p1_pick: prev.battle && prev.battle.p1_pick,
                p1_gimmick: prev.battle && prev.battle.p1_gimmick
            });
            try {
                await this.pushData({ battle }, prev);
            } catch (e) {
                if (!inRoom(id, token)) return;
                state.p2Action = prevAction2;
                state.currentPlayer = prevPlayer2;
                this._restoreTurnUiAfterSendFailure();
                console.warn('[OnlinePvP] handlePvPPlayTurn (P2) push', e);
                return;
            }
            /* Host runs resolution when guest's p2 pick arrives — see consumeRemoteForHost from onOnlineRoomData */
        },

        async consumeRemoteForHost(state, settings, d) {
            if (role !== 1 || !d || !d.battle || roomDeparture || state.isOver) return;
            if (hostPendingPublication) return;
            const b = d.battle;
            if (b.engine === 'showdown') {
                if (state.battleEngine !== 'showdown' || b.pending_turn !== state._onlineNativeRevision ||
                    (d.round_number || 1) !== state._onlineNativeRound) return;
                const needsP1 = !!nativeRequest(state, 1);
                const needsP2 = !!nativeRequest(state, 2);
                if ((!needsP1 && !needsP2) || (needsP1 && !b.p1_pick) || (needsP2 && !b.p2_pick)) return;
            } else if (!b.p1_pick || !b.p2_pick) return;
            if (state.isLocked || hostResolving) return;
            // Fence: a re-delivered row (or a timeout that raced a real pick) can
            // still carry both picks for a turn the host already resolved+pushed.
            // Without this, the boolean `hostResolving` is the only guard and a
            // second distinct UPDATE could double-apply the same turn.
            const turn = (typeof b.pending_turn === 'number') ? b.pending_turn : null;
            if (turn !== null && turn <= hostLastResolvedTurn) return;
            hostResolving = true;
            const id = roomId;
            const token = roomToken;
            try {
                await this._hostRunResolution(state, d);
            } finally {
                if (inRoom(id, token)) hostResolving = false;
            }
        },

        async _hostRunResolution(state, room) {
            const id = roomId;
            const token = roomToken;
            const remoteBattle = room.battle;
            const deser = (p, isP1) => {
                if (!p) return null;
                const a = { moveIndex: p.moveIndex, switchIndex: p.switchIndex, aiMove: null };
                if (p.aiMoveName) {
                    const mon = isP1 ? state.pActive : state.fActive;
                    const mv = mon && mon.moves ? mon.moves.find((m) => m.name === p.aiMoveName) : null;
                    if (mv) a.aiMove = mv;
                }
                return a;
            };
            const native = remoteBattle.engine === 'showdown';
            state.p1Action = deser(native && !nativeRequest(state, 1) ? null : remoteBattle.p1_pick, true);
            state.p2Action = deser(native && !nativeRequest(state, 2) ? null : remoteBattle.p2_pick, false);
            if (remoteBattle.p1_gimmick !== undefined) state.p1GimmickIntent = remoteBattle.p1_gimmick;
            if (remoteBattle.p2_gimmick !== undefined) state.p2GimmickIntent = remoteBattle.p2_gimmick;

            if (typeof global.__runLockedPvPTurnResolution === 'function') {
                await global.__runLockedPvPTurnResolution();
            }
            if (!inRoom(id, token) || roomDeparture) return;

            const resolvedTurn = remoteBattle.pending_turn || hostLastResolvedTurn + 1;
            if (native) state._onlineNativeRevision = resolvedTurn + 1;
            const blob = exportBattleSnapshot(state);
            const h = simpleHash(blob);
            hostLastResolvedTurn = resolvedTurn;
            const battle = Object.assign({}, remoteBattle, {
                p1_pick: null,
                p2_pick: null,
                p1_gimmick: null,
                p2_gimmick: null,
                resolved_turn: resolvedTurn,
                pending_turn: resolvedTurn + 1,
                state_blob: blob,
                state_hash: h,
                presentation: native ? global.consumeOnlineBattleMotion?.() || [] : []
            });
            const patch = { battle, battle_log_html: captureBattleLogHtml() };
            let winner = null;
            const round = room.round_number || 1;
            if (state.isOver) {
                const p1Alive = state.playerParty.some((m) => m.currentHp > 0);
                const fAlive = state.foeParty.some((m) => m.currentHp > 0);
                winner = native ? state.nativeWinner ?? null : p1Alive === fAlive ? null : (p1Alive ? 1 : 2);
                // Publish the final state and its score together. Replaying
                // the same write after a lost response keeps absolute scores.
                Object.assign(patch, {
                    phase: 'done',
                    p1_wins: (room.p1_wins || 0) + (winner === 1 ? 1 : 0),
                    p2_wins: (room.p2_wins || 0) + (winner === 2 ? 1 : 0),
                    round_number: round,
                });
            }
            global.__onlineBattleDeadlineIso = null;
            hostPendingPublication = { id, token, patch, state, round, winner, retries: 0, failed: false, sending: null };
            await this._publishHostTurn();
        },

        _publishHostTurn(head) {
            const turn = hostPendingPublication;
            if (!turn || !inRoom(turn.id, turn.token)) return Promise.resolve(true);
            if (turn.sending) return turn.sending;
            if (hostPublicationTimer !== null) global.clearTimeout(hostPublicationTimer);
            hostPublicationTimer = null;
            const publish = async () => {
                try {
                    let current = head;
                    if (!current && turn.failed) {
                        const { data: row, error } = await getClient().from('pvp_rooms').select('data').eq('id', turn.id).single();
                        if (error || !row?.data) throw error || new Error('Room is unavailable');
                        current = row.data;
                    }
                    if (hostPendingPublication !== turn || !inRoom(turn.id, turn.token)) return false;
                    const round = current?.round_number || turn.round;
                    if (round !== turn.round) {
                        hostPendingPublication = null;
                        return false;
                    }
                    const resolved = current?.battle?.resolved_turn || 0;
                    if (resolved < turn.patch.battle.resolved_turn) {
                        const deadline = !turn.state.isOver && typeof global.computeOnlineBattleTurnDeadlineIso === 'function'
                            ? global.computeOnlineBattleTurnDeadlineIso(turn.state) : null;
                        await this.pushData({ ...turn.patch, battle_turn_deadline_iso: deadline });
                        if (hostPendingPublication !== turn || !inRoom(turn.id, turn.token) || roomDeparture) return false;
                        global.__onlineBattleDeadlineIso = deadline;
                    } else {
                        global.__onlineBattleDeadlineIso = current.battle_turn_deadline_iso || null;
                        if (current.battle.state_hash !== turn.patch.battle.state_hash) {
                            hostPendingPublication = null;
                            return false;
                        }
                    }
                    hostPendingPublication = null;
                    void global.presentOnlineBattleMotion?.(turn.patch.battle.presentation, turn.round, turn.patch.battle.resolved_turn);
                    if (turn.patch.phase === 'done') {
                        global.__onlineP1Wins = turn.patch.p1_wins;
                        global.__onlineP2Wins = turn.patch.p2_wins;
                        global.__onlineRoundNumber = turn.round;
                        global.updateOnlineEndScreenScore?.();
                        if (turn.winner) void reportWinIfConfigured(turn.winner === 1);
                    }
                    return true;
                } catch (error) {
                    if (hostPendingPublication !== turn || !inRoom(turn.id, turn.token)) return false;
                    if (!turn.failed) global.logMsg?.('Connection interrupted. Reconnecting to share the resolved turn…', 'info');
                    turn.failed = true;
                    const delay = HOST_PUBLISH_RETRY_MS[turn.retries++];
                    if (delay !== undefined) {
                        hostPublicationTimer = global.setTimeout(() => {
                            hostPublicationTimer = null;
                            void this._publishHostTurn();
                        }, delay);
                    }
                    console.warn('[OnlinePvP] publish resolved turn', error);
                    return false;
                } finally {
                    turn.sending = null;
                }
            };
            turn.sending = publish();
            return turn.sending;
        },

        async hostResolveGuestBattleTimeout(state, settings) {
            if (role !== 1 || !roomId || hostPendingPublication || roomDeparture || departureRequest) return;
            const sb = getClient();
            if (!sb) return;
            if (global.__onlineBattleDeadlineFiring) return;
            const id = roomId;
            const token = roomToken;
            const { data: row, error: rowErr } = await sb.from('pvp_rooms').select('data').eq('id', id).single();
            if (!inRoom(id, token)) return;
            if (rowErr) console.warn('[OnlinePvP] hostResolveGuestBattleTimeout fetch', rowErr);
            if (!row || !row.data || !row.data.battle) return;
            if (readDeparture(row.data)) return this._onRemoteRow(row);
            const room = withNativeChoices(row.data);
            const b = room.battle;
            const hasHostPick = b.engine === 'showdown' ? !nativeRequest(state, 1) || b.p1_pick : b.p1_pick;
            if (!hasHostPick || b.p2_pick || state.isLocked) return;
            if (state.currentPlayer !== 2) return;
            if (hostResolving) return;
            // Same fence as consumeRemoteForHost: don't synthesize a timeout pick for a
            // turn the host already resolved (e.g. a real guest pick landed first).
            const timeoutTurn = (typeof b.pending_turn === 'number') ? b.pending_turn : null;
            if (timeoutTurn !== null && timeoutTurn <= hostLastResolvedTurn) return;
            if (typeof global._pvpBuildTimeoutAction !== 'function') return;
            global.__onlineBattleDeadlineFiring = true;
            try {
                if (typeof global.logMsg === 'function') global.logMsg("Time's up — AI chose Player 2's move.", 'info');
                const action = global._pvpBuildTimeoutAction();
                if (!action) return;
                const g2 = state.p2GimmickIntent ? deepClone(state.p2GimmickIntent) : null;
                const remoteBattle = {
                    ...b,
                    p1_pick: b.p1_pick,
                    p2_pick: encodeAction(action),
                    p1_gimmick: b.p1_gimmick,
                    p2_gimmick: g2
                };
                await this.consumeRemoteForHost(state, settings, { ...room, battle: remoteBattle });
            } catch (e) {
                console.warn('[OnlinePvP] hostResolveGuestBattleTimeout', e);
            } finally {
                global.__onlineBattleDeadlineFiring = false;
            }
        },

        async afterHostStartBattle(state) {
            if (!this.isHost() || !roomId || roomDeparture) return false;
            const id = roomId;
            const token = roomToken;
            // New battle (incl. rematch) resets pending_turn to 1, so clear the fence
            // or the first turn of a rematch would be skipped as "already resolved".
            hostLastResolvedTurn = 0;
            const openingStillActive = () => inRoom(id, token) && !roomDeparture && !state.isOver;
            for (const delay of [0, ...HOST_PUBLISH_RETRY_MS]) {
                if (delay) await new Promise(resolve => global.setTimeout(resolve, delay));
                if (!openingStillActive()) return false;
                try {
                    const { data: row, error } = await getClient().from('pvp_rooms').select('data').eq('id', id).single();
                    if (!openingStillActive()) return false;
                    if (error || !row?.data) throw error || new Error('Room is unavailable');
                    const room = row.data;
                    if (readDeparture(room)) {
                        void this._onRemoteRow(row);
                        return false;
                    }
                    const round = room.round_number || 1;
                    const native = state.battleEngine === 'showdown';
                    if (native) {
                        state._onlineNativeRevision = 1;
                        state._onlineNativeRound = round;
                    }
                    const blob = exportBattleSnapshot({ ...state, isLocked: false });
                    const hash = simpleHash(blob);
                    // When the server accepted the opening but its reply was lost,
                    // use the saved board rather than publishing it again.
                    if (room.phase === 'battle' && room.battle_start_hash === hash) {
                        global.__onlineBattleDeadlineIso = room.battle_turn_deadline_iso || null;
                        return true;
                    }
                    if (room.phase !== 'draft') return false;
                    const deadline = global.computeOnlineBattleTurnDeadlineIso?.(state) || null;
                    await this.pushData({
                        phase: 'battle',
                        draft_deadline_iso: null,
                        battle_turn_deadline_iso: deadline,
                        battle_start_blob: blob,
                        battle_start_hash: hash,
                        battle_log_html: captureBattleLogHtml(),
                        battle: {
                            ...(native ? { engine: 'showdown' } : {}),
                            pending_turn: 1,
                            p1_pick: null,
                            p2_pick: null,
                            p1_gimmick: null,
                            p2_gimmick: null,
                            resolved_turn: 0,
                            state_blob: null,
                            state_hash: null
                        }
                    });
                    if (!openingStillActive()) return false;
                    global.__onlineBattleDeadlineIso = deadline;
                    return true;
                } catch (error) {
                    if (!openingStillActive()) return false;
                    console.warn('[OnlinePvP] publish battle opening', error);
                }
            }
            return false;
        },

        async guestApplyBattleStart(state, roomData) {
            const blob = typeof roomData === 'string' ? roomData : (roomData && roomData.battle_start_blob);
            if (!blob) return false;
            state.revealedHost = new Set();
            // Sync display names from room data
            if (roomData && typeof roomData === 'object') {
                if (roomData.host_display_name) global.__onlineHostName = roomData.host_display_name;
                if (roomData.guest_display_name) global.__onlineGuestName = roomData.guest_display_name;
                if (typeof roomData.p1_wins === 'number') global.__onlineP1Wins = roomData.p1_wins;
                if (typeof roomData.p2_wins === 'number') global.__onlineP2Wins = roomData.p2_wins;
                if (typeof roomData.round_number === 'number') global.__onlineRoundNumber = roomData.round_number;
                if (roomData.match_options && roomData.match_options.match_format) global.__onlineMatchFormat = roomData.match_options.match_format;
            }
            if (!applyBattleSnapshot(state, blob)) return false;
            global.resetOnlineBattleMotion?.();
            if (typeof roomData === 'object' && roomData && roomData.battle_log_html !== undefined) {
                applyBattleLogHtml(roomData.battle_log_html);
            }
            if (global.AudioSystem && typeof global.AudioSystem.startNewBattle === 'function') {
                try { global.AudioSystem.startNewBattle(); } catch (e) { /* optional audio hook */ }
            }
            const scrDraft = global.document && global.document.getElementById('screen-draft');
            const scrBattle = global.document && global.document.getElementById('screen-battle');
            const gScore = global.document && global.document.getElementById('gauntlet-score');
            if (scrDraft) scrDraft.classList.add('hidden');
            if (scrBattle) scrBattle.classList.remove('hidden');
            if (gScore) gScore.classList.add('hidden');
            if (typeof global.updateUI === 'function') global.updateUI();
            const moveMenuG = global.document && global.document.getElementById('move-menu');
            const cmdMenuG = global.document && global.document.getElementById('command-menu');
            if (moveMenuG) moveMenuG.classList.add('hidden');
            if (cmdMenuG) cmdMenuG.classList.remove('hidden');
            if (typeof global.applyBattleLogDockClass === 'function') global.applyBattleLogDockClass();
            if (typeof global.updateOnlineBattleScoreOverlay === 'function') global.updateOnlineBattleScoreOverlay();
            if (state.battleEngine === 'showdown') global.refreshNativeBattleUi?.();
            try { global.syncBattleActiveHighlight(); } catch (e) { /* optional UI hook */ }
            return true;
        },

        async guestApplyBattleBlob(state, d) {
            const b = d.battle || {};
            if (!b.state_blob) return false;
            const previousRevision = state._onlineNativeRevision;
            if (!applyBattleSnapshot(state, b.state_blob)) return false;
            if (d && d.battle_log_html !== undefined) applyBattleLogHtml(d.battle_log_html);
            if (typeof global.updateUI === 'function') global.updateUI();
            state.isLocked = false;
            const cmdEnd = global.document && global.document.getElementById('command-menu');
            if (!state.isOver) {
                if (cmdEnd) cmdEnd.classList.remove('hidden');
                if (state.battleEngine === 'showdown') global.refreshNativeBattleUi?.();
            } else if (role === 2 && typeof global.showEndScreen === 'function') {
                const p1s = state.playerParty.some((m) => m.currentHp > 0);
                const p2s = state.foeParty.some((m) => m.currentHp > 0);
                const p1Name = global.__onlineHostName || 'Host';
                const p2Name = global.__onlineGuestName || 'Guest';
                const winner = state.battleEngine === 'showdown' ? state.nativeWinner : p1s === p2s ? null : p1s ? 1 : 2;
                if (winner === 2) global.showEndScreen('VICTORY!', `You (${p2Name}) won this round!`, true);
                else if (winner === 1) global.showEndScreen('DEFEAT', `${p1Name} won this round.`, false);
                else global.showEndScreen('DRAW', 'The round ended in a draw.', false);
            }
            try { global.syncBattleActiveHighlight(); } catch (e) { /* optional UI hook */ }
            if (b.resolved_turn === previousRevision) {
                void global.presentOnlineBattleMotion?.(b.presentation, d.round_number || 1, b.resolved_turn);
            }
            const localH = simpleHash(b.state_blob);
            if (b.state_hash && localH !== b.state_hash && typeof global.logMsg === 'function') {
                global.logMsg('[Online] State hash mismatch — applied host snapshot.', 'info');
            }
            return true;
        },

        buildMatchOptionsFromSettings,
        applyMatchOptionsToSettings,
        localBattleOptions(settings) {
            return guestRules?.settings === settings ? guestRules.local : settings;
        },
        exportBattleSnapshot,
        applyBattleSnapshot,
        simpleHash,
        sanitizeBattleLogHtml, // exposed for tests; pure allowlist sanitizer
        getDisplayName() {
            return (global.localStorage.getItem(STORAGE_KEY) || '').trim() || 'Trainer';
        },
        setDisplayName(n) {
            // Sanitize: strip HTML tags / control chars / leading-trailing
            // whitespace, then cap at 24. Pre-fix this just trimmed + sliced;
            // a craftedname like `<img src=x onerror=alert(1)>` survived and
            // would have been a latent XSS if any callsite ever switched
            // from innerText to innerHTML.
            const clean = String(n || '')
                .replace(/[<>]/g, '')             // strip angle brackets
                .replace(/[\x00-\x1f\x7f]/g, '')       // strip control chars + DEL
                .trim()
                .slice(0, 24);
            global.localStorage.setItem(STORAGE_KEY, clean || 'Trainer');
        }
    };

    global.OnlineBattle = OnlineBattle;
    global.__onlinePvpConfigured = configured;
    global.addEventListener?.('online', () => {
        if (OnlineBattle.isActive()) void OnlineBattle._resyncFromHead();
    });
})(typeof window !== 'undefined' ? window : globalThis);
