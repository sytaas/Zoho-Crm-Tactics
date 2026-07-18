// Background Service Worker v6
// SINGLE SOURCE OF TRUTH: chahe 10 Zoho tabs khule hon, alarm sirf EK BAAR bajega
// aur notification bhi sirf EK aayegi (purani replace hogi, stack nahi hogi)

let isAlarmActive = false;
let tabsShowingPopup = new Set(); // jo tabs abhi popup dikha rahe hain

const NOTIF_ID = 'zoho-lead-alert'; // fixed ID = purani replace hogi, spam nahi hoga

// ---- OFFSCREEN DOCUMENT for audio (lightweight, single instance) ----
async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });
  if (existing.length > 0) return;

  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Play alarm sound for new lead alert'
  });
}

async function startAlarmSound() {
  await ensureOffscreenDocument();
  chrome.runtime.sendMessage({ type: 'OFFSCREEN_PLAY' });
}

async function stopAlarmSound() {
  try {
    chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP' });
  } catch (e) {}
}

// ---- SINGLE NOTIFICATION (replaces old one, no spam) ----
function showNotification() {
  chrome.notifications.create(NOTIF_ID, {
    type: 'basic',
    iconUrl: 'icon.png',
    title: '🔔 New Lead - Zoho CRM',
    message: 'Naya lead aaya hai. Click karke band karo.',
    priority: 2,
    requireInteraction: true
  });
  // create() khud hi same-ID notification replace kar deta hai - duplicate nahi banega
}

function clearNotification() {
  chrome.notifications.clear(NOTIF_ID);
}

// ---- CORE LOGIC ----
function evaluateAlarmState() {
  const shouldBeActive = tabsShowingPopup.size > 0;

  if (shouldBeActive && !isAlarmActive) {
    isAlarmActive = true;
    startAlarmSound();
    showNotification();
  } else if (!shouldBeActive && isAlarmActive) {
    isAlarmActive = false;
    stopAlarmSound();
    clearNotification();
  }
}

function stopEverything() {
  isAlarmActive = false;
  tabsShowingPopup.clear();
  stopAlarmSound();
  clearNotification();
}

// ---- MESSAGE HANDLING ----
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  if (message.type === 'LEAD_POPUP_SHOWN' && tabId) {
    tabsShowingPopup.add(tabId);
    evaluateAlarmState();
  }

  if (message.type === 'LEAD_POPUP_GONE' && tabId) {
    tabsShowingPopup.delete(tabId);
    evaluateAlarmState();
  }

  if (message.type === 'TEST_ALARM') {
    isAlarmActive = true;
    startAlarmSound();
    showNotification();
    sendResponse({ success: true });
  }

  if (message.type === 'STOP_ALARM') {
    stopEverything();
    sendResponse({ success: true });
  }

  if (message.type === 'GET_STATUS') {
    sendResponse({ alarmActive: isAlarmActive, activeTabs: tabsShowingPopup.size });
  }

  return true; // async response allowed
});

// Tab band ho jaaye toh uska entry hata do (memory leak na ho, aur alarm sahi state mein rahe)
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabsShowingPopup.has(tabId)) {
    tabsShowingPopup.delete(tabId);
    evaluateAlarmState();
  }
});

// Notification pe click = alarm band + Zoho tab pe le jaao
chrome.notifications.onClicked.addListener((notifId) => {
  if (notifId === NOTIF_ID) {
    stopEverything();
    // Pehla Zoho tab dhundo aur focus karo
    chrome.tabs.query({ url: ["https://*.zoho.com/*", "https://*.zohocrm.com/*", "https://*.zoho.in/*"] }, (tabs) => {
      if (tabs[0]) {
        chrome.windows.update(tabs[0].windowId, { focused: true });
        chrome.tabs.update(tabs[0].id, { active: true });
      }
    });
  }
});
