/* The page side of the offline worker protocol. Keep UI and saves outside this module. */
(function (global) {
    'use strict';
    let requestSequence = 0;

    async function active() {
        const workers = global.navigator?.serviceWorker;
        if (!workers) return null;
        try { return workers.controller || (await workers.getRegistration())?.active || null; }
        catch (_) { return null; }
    }

    async function prepare() {
        const registration = await global.prepareOfflineWorker?.();
        if (!registration) return false;
        if (registration.active) return true;
        const worker = registration.installing || registration.waiting;
        if (!worker) return false;
        let timer;
        let onStateChange;
        try {
            const ready = await Promise.race([
                global.navigator.serviceWorker.ready,
                new Promise(resolve => {
                    onStateChange = () => { if (worker.state === 'redundant') resolve(null); };
                    worker.addEventListener('statechange', onStateChange);
                    timer = setTimeout(() => resolve(null), 120000);
                    onStateChange();
                }),
            ]);
            return Boolean(ready?.active && ready.scope === registration.scope);
        } finally {
            clearTimeout(timer);
            worker.removeEventListener('statechange', onStateChange);
        }
    }

    function request(worker, message, doneType, onProgress, idleMs = 10000) {
        const workers = global.navigator?.serviceWorker;
        if (!worker || !workers) return Promise.resolve(null);
        // A suspended or replaced worker may never reply. Progress renews the deadline.
        const batchId = message.batchId || `r${++requestSequence}-${Date.now()}`;
        return new Promise(resolve => {
            let timer;
            function finish(result) {
                clearTimeout(timer);
                workers.removeEventListener('message', onMessage);
                resolve(result);
            }
            function arm() {
                clearTimeout(timer);
                timer = setTimeout(() => finish(null), idleMs);
            }
            function onMessage(event) {
                if (event.source !== worker || event.data?.batchId !== batchId) return;
                if (event.data.type === doneType) finish(event.data);
                else if (event.data.type === 'SYNC_PROGRESS') {
                    arm();
                    onProgress?.(event.data);
                }
            }
            workers.addEventListener('message', onMessage);
            arm();
            try { worker.postMessage({ ...message, batchId }); }
            catch (_) { finish(null); }
        });
    }

    global.OfflineWorker = Object.freeze({ active, prepare, request });
})(globalThis);
