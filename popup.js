const ALLOWED_PREFIXES = [
  'http://localhost:8000/',
  'http://127.0.0.1:8000/'
];

const companyInput = document.getElementById('company');
const limitInput = document.getElementById('limit');
const dryRunInput = document.getElementById('dryRun');
const confirmEachInput = document.getElementById('confirmEach');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const resetBtn = document.getElementById('resetBtn');
const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle('error', isError);
}

function renderSummary(data = {}) {
  const count = data.count ?? 0;
  const limit = data.limit ?? 3;
  const skipped = data.skipped ?? 0;
  const seenCount = Array.isArray(data.processedIds) ? data.processedIds.length : 0;
  const mode = data.dryRun === false ? 'Live' : 'Dry run';
  summaryEl.textContent = `Mode: ${mode} · Matched: ${count}/${limit} · Skipped: ${skipped} · Saved history: ${seenCount}`;
}

async function getActiveSupportedTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) {
    throw new Error('No active tab found.');
  }
  const allowed = ALLOWED_PREFIXES.some((prefix) => tab.url.startsWith(prefix));
  if (!allowed) {
    throw new Error('Open http://localhost:8000/mock-people.html first (or add your target URL to manifest.json).');
  }
  return tab;
}

async function sendToTab(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    throw new Error('Could not reach page script. Refresh the tab and try again.');
  }
}

async function persistForm() {
  await chrome.storage.local.set({
    company: companyInput.value.trim(),
    limit: Number(limitInput.value) || 3,
    dryRun: dryRunInput.checked,
    confirmEach: confirmEachInput.checked
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const saved = await chrome.storage.local.get({
      company: 'Acme Corp',
      limit: 3,
      dryRun: true,
      confirmEach: true,
      lastStatus: 'Idle',
      count: 0,
      skipped: 0,
      processedIds: []
    });
    companyInput.value = saved.company;
    limitInput.value = String(saved.limit);
    dryRunInput.checked = Boolean(saved.dryRun);
    confirmEachInput.checked = Boolean(saved.confirmEach);
    setStatus(saved.lastStatus);
    renderSummary(saved);
  } catch (err) {
    setStatus(`Failed to load settings: ${err.message}`, true);
  }
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local') return;
  if (changes.lastStatus) {
    setStatus(changes.lastStatus.newValue ?? 'Idle');
  }
  try {
    const data = await chrome.storage.local.get(['limit', 'dryRun', 'count', 'skipped', 'processedIds']);
    renderSummary(data);
  } catch {
    // Ignore transient read errors if popup is closing
  }
});

[companyInput, limitInput, dryRunInput, confirmEachInput].forEach((el) => {
  el.addEventListener('change', async () => {
    try {
      await persistForm();
    } catch (err) {
      setStatus(`Save failed: ${err.message}`, true);
    }
  });
});

startBtn.addEventListener('click', async () => {
  const company = companyInput.value.trim();
  const limit = Number(limitInput.value);
  const dryRun = dryRunInput.checked;
  const confirmEach = confirmEachInput.checked;

  if (!company) {
    setStatus('Enter a target company name.', true);
    return;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    setStatus('Max requests (N) must be a whole number from 1 to 50.', true);
    return;
  }

  try {
    const tab = await getActiveSupportedTab();
    await chrome.storage.local.set({
      company,
      limit,
      dryRun,
      confirmEach,
      running: true,
      count: 0,
      skipped: 0,
      lastStatus: dryRun ? 'Starting dry run...' : 'Starting live run...'
    });
    const res = await sendToTab(tab.id, {
      type: 'CC_START',
      company,
      limit,
      dryRun,
      confirmEach
    });
    setStatus(res?.message ?? 'Started.');
  } catch (err) {
    await chrome.storage.local.set({ running: false, lastStatus: err.message });
    setStatus(err.message, true);
  }
});

stopBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.local.set({ running: false, lastStatus: 'Stopping...' });
    const tab = await getActiveSupportedTab();
    const res = await sendToTab(tab.id, { type: 'CC_STOP' });
    setStatus(res?.message ?? 'Stopped.');
  } catch (err) {
    setStatus(err.message, true);
  }
});

resetBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.local.set({
      running: false,
      count: 0,
      skipped: 0,
      processedIds: [],
      lastStatus: 'History & highlights cleared.'
    });
    const tab = await getActiveSupportedTab();
    await sendToTab(tab.id, { type: 'CC_CLEAR' });
    setStatus('History & highlights cleared.');
  } catch (err) {
    setStatus(err.message, true);
  }
});
