/**
 * Adapt these selectors when moving from mock-people.html to another site.
 * Prefer semantic attributes (aria-label, data-*, role) over obfuscated CSS classes.
 */
const SELECTORS = {
  card: '[data-person-card]',
  profileIdAttr: 'data-person-id',
  name: '[data-person-name]',
  company: '[data-person-company]',
  connectButton: 'button[data-action="connect"]',
  modalConfirmButton: '[data-modal="connect"] button[data-action="confirm-send"]'
};

const STEP_DELAY_MS = 900;
const MODAL_WAIT_MS = 350;

let isRunning = false;
let stopRequested = false;
let panelHost = null;
let panelTextEl = null;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureStatusPanel() {
  if (panelHost && document.contains(panelHost)) return;

  panelHost = document.createElement('div');
  panelHost.id = 'cc-helper-host';
  const shadow = panelHost.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    .pill {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483647;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 999px;
      background: #111827;
      color: #f9fafb;
      font: 12px/1.3 system-ui, -apple-system, sans-serif;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
    }
    button {
      border: 1px solid #ef4444;
      background: #dc2626;
      color: #fff;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover {
      opacity: 0.9;
    }
  `;

  const pill = document.createElement('div');
  pill.className = 'pill';

  panelTextEl = document.createElement('span');
  panelTextEl.textContent = 'Ready';

  const stopBtn = document.createElement('button');
  stopBtn.textContent = 'Stop';
  stopBtn.addEventListener('click', async () => {
    stopRequested = true;
    await chrome.storage.local.set({ running: false, lastStatus: 'Stopped from page panel.' });
    updatePanel('Stopped.');
  });

  pill.append(panelTextEl, stopBtn);
  shadow.append(style, pill);
  document.body.appendChild(panelHost);
}

function updatePanel(text) {
  ensureStatusPanel();
  panelTextEl.textContent = text;
}

async function batchUpdate(elements, fn) {
  const BATCH_SIZE = 20;
  for (let i = 0; i < elements.length; i += BATCH_SIZE) {
    const batch = elements.slice(i, i + BATCH_SIZE);
    await new Promise((resolve) =>
      requestAnimationFrame(() => {
        batch.forEach(fn);
        resolve();
      })
    );
    if (globalThis.scheduler?.yield) {
      await scheduler.yield();
    }
  }
}

async function clearHighlights() {
  const cards = Array.from(document.querySelectorAll(SELECTORS.card));
  await batchUpdate(cards, (card) => {
    card.style.outline = '';
    card.style.outlineOffset = '';
    card.removeAttribute('data-cc-helper-state');
  });
  if (panelHost) {
    panelHost.remove();
    panelHost = null;
    panelTextEl = null;
  }
}

async function markCard(card, outlineColor, state) {
  await new Promise((resolve) =>
    requestAnimationFrame(() => {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.style.outline = `3px solid ${outlineColor}`;
      card.style.outlineOffset = '3px';
      card.setAttribute('data-cc-helper-state', state);
      resolve();
    })
  );
}

async function updateProgress(lastStatus, count, skipped, processedIds) {
  await chrome.storage.local.set({ lastStatus, count, skipped, processedIds });
  updatePanel(lastStatus);
}

async function runHelper({ company, limit, dryRun, confirmEach }) {
  if (isRunning) return;
  isRunning = true;
  stopRequested = false;

  const target = company.toLowerCase();
  const stored = await chrome.storage.local.get({ processedIds: [] });
  const processedSet = new Set(stored.processedIds);
  let count = 0;
  let skipped = 0;

  try {
    const cards = Array.from(document.querySelectorAll(SELECTORS.card));
    const modeLabel = dryRun ? 'DRY RUN' : 'LIVE';
    console.info(`[CC Helper] Starting ${modeLabel} for "${company}" (limit=${limit}, cards=${cards.length})`);
    updatePanel(`${modeLabel}: scanning ${cards.length} cards...`);

    for (const card of cards) {
      const { running = false } = await chrome.storage.local.get('running');
      if (stopRequested || !running) {
        const msg = `Stopped (${count}/${limit} matched, ${skipped} skipped).`;
        console.info(`[CC Helper] ${msg}`);
        await updateProgress(msg, count, skipped, Array.from(processedSet));
        return;
      }

      if (count >= limit) break;

      const cardId = card.getAttribute(SELECTORS.profileIdAttr) ?? card.textContent.trim().slice(0, 40);
      const name = card.querySelector(SELECTORS.name)?.textContent?.trim() ?? 'Unknown';
      const cardCompany = card.querySelector(SELECTORS.company)?.textContent?.trim() ?? '';

      if (!cardCompany.toLowerCase().includes(target)) {
        continue;
      }

      if (processedSet.has(cardId)) {
        skipped += 1;
        console.info(`[CC Helper] Skip (already processed): ${name} (${cardCompany})`);
        continue;
      }

      const connectBtn = card.querySelector(SELECTORS.connectButton);
      if (!connectBtn || connectBtn.disabled) {
        skipped += 1;
        console.info(`[CC Helper] Skip (not connectable): ${name} (${cardCompany})`);
        continue;
      }

      if (dryRun) {
        await markCard(card, '#f59e0b', 'dry-run');
        count += 1;
        const msg = `DRY RUN [${count}/${limit}]: would connect with ${name}`;
        console.info(`[CC Helper] ${msg} (${cardCompany})`);
        await updateProgress(msg, count, skipped, Array.from(processedSet));
        await wait(STEP_DELAY_MS);
        continue;
      }

      await markCard(card, '#0a66c2', 'active');

      if (confirmEach) {
        const approved = window.confirm(`Send connection request ${count + 1}/${limit} to ${name} (${cardCompany})?`);
        if (!approved) {
          skipped += 1;
          await markCard(card, '#6b7280', 'skipped');
          console.info(`[CC Helper] User skipped: ${name} (${cardCompany})`);
          await updateProgress(`Skipped ${name} (${count}/${limit}).`, count, skipped, Array.from(processedSet));
          continue;
        }
      }

      connectBtn.click();
      await wait(MODAL_WAIT_MS);

      const modalConfirm = document.querySelector(SELECTORS.modalConfirmButton);
      if (modalConfirm && !modalConfirm.disabled) {
        modalConfirm.click();
      }

      count += 1;
      processedSet.add(cardId);
      await markCard(card, '#16a34a', 'sent');
      const msg = `Sent ${count}/${limit}: ${name}`;
      console.info(`[CC Helper] ${msg} (${cardCompany})`);
      await updateProgress(msg, count, skipped, Array.from(processedSet));
      await wait(STEP_DELAY_MS);
    }

    const doneMsg = dryRun
      ? `Dry run finished: ${count}/${limit} would match, ${skipped} skipped.`
      : `Finished: ${count}/${limit} sent, ${skipped} skipped.`;
    console.info(`[CC Helper] ${doneMsg}`);
    await updateProgress(doneMsg, count, skipped, Array.from(processedSet));
  } catch (err) {
    console.error('[CC Helper] Error:', err);
    await updateProgress(`Error: ${err.message}`, count, skipped, Array.from(processedSet));
  } finally {
    isRunning = false;
    stopRequested = false;
    await chrome.storage.local.set({ running: false });
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'CC_STOP') {
    stopRequested = true;
    sendResponse({ message: 'Stopping...' });
    return;
  }

  if (message.type === 'CC_CLEAR') {
    (async () => {
      try {
        await clearHighlights();
        sendResponse({ message: 'Cleared.' });
      } catch (err) {
        sendResponse({ message: `Clear failed: ${err.message}` });
      }
    })();
    return true;
  }

  if (message.type === 'CC_START') {
    (async () => {
      try {
        if (isRunning) {
          sendResponse({ message: 'Already running. Click Stop first.' });
          return;
        }
        sendResponse({
          message: `${message.dryRun ? 'Dry run' : 'Live'} started for ${message.company} (max ${message.limit}).`
        });
        await runHelper(message);
      } catch (err) {
        console.error('[CC Helper] Start failed:', err);
      }
    })();
    return true;
  }
});
