// Background Service Worker v7
// - Koi bhi popup → alarm bajega
// - Sirf "New Leads" popup → counter +1
// - Counter roz midnight pe reset
// - Ek hi alarm, ek hi notification (no spam)

let isAlarmActive = false;
let tabsShowingPopup = new Set();

const NOTIF_ID = 'zoho-lead-alert';
const STORAGE_KEY = 'leadCountData';

// ---- COUNTER ----
async function getCountData() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      const today = getTodayStr();
      const data = result[STORAGE_KEY];
      if (data && data.date === today) {
        resolve(data);
      } else {
        // Naya din - reset
        const fresh = { date: today, count: 0 };
        chrome.storage.local.set({ [STORAGE_KEY]: fresh });
        resolve(fresh);
      }
    });
  });
}

async function incrementCount() {
  const data = await getCountData();
  data.count += 1;
  chrome.storage.local.set({ [STORAGE_KEY]: data });
  return data.count;
}

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Midnight pe auto reset ke liye Chrome alarm
chrome.alarms.create('midnightReset', { when: nextMidnight(), periodInMinutes: 1440 });

function nextMidnight() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime();
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'midnightReset') {
    const today = getTodayStr();
    chrome.storage.local.set({ [STORAGE_KEY]: { date: today, count: 0 } });
  }
});

// ---- OFFSCREEN AUDIO ----
async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (existing.length > 0) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['AUDIO_PLAYBACK'],
    justification: 'Alarm sound for new lead'
  });
}

async function startSound() {
  await ensureOffscreen();
  chrome.runtime.sendMessage({ type: 'OFFSCREEN_PLAY' }).catch(() => {});
}

function stopSound() {
  chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP' }).catch(() => {});
}

// ---- NOTIFICATION ----
function showNotification(count, isNewLead) {
  const subtitle = isNewLead
    ? `Aaj ke new leads: ${count}`
    : 'In Discussion / ATC lead';

  chrome.notifications.create(NOTIF_ID, {
    type: 'basic',
    iconUrl: 'icon.png',
    title: '🔔 Zoho CRM - Naya Lead',
    message: subtitle,
    priority: 2,
    requireInteraction: true
  });
}

function clearNotification() {
  chrome.notifications.clear(NOTIF_ID);
}

// ---- CORE ALARM LOGIC ----
async function onPopupShown(isNewLead) {
  let count = (await getCountData()).count;

  // Counter sirf New Leads ke liye
  if (isNewLead) {
    count = await incrementCount();
  }

  if (!isAlarmActive) {
    isAlarmActive = true;
    startSound();
    showNotification(count, isNewLead);
  }
}

function onPopupGone() {
  if (tabsShowingPopup.size === 0 && isAlarmActive) {
    // Popup chala gaya - alarm band karo
    // (user ne manually band nahi kiya toh bhi band hoga)
    // Comment karo neeche wali 3 lines agar ye behaviour nahi chahiye
    // isAlarmActive = false;
    // stopSound();
    // clearNotification();
    // For now: alarm tab tak bajta rahega jab tak user STOP dabaye
  }
}

function stopEverything() {
  isAlarmActive = false;
  tabsShowingPopup.clear();
  stopSound();
  clearNotification();
}

// ---- MESSAGES ----
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = sender.tab?.id;

  if (message.type === 'LEAD_POPUP_SHOWN' && tabId) {
    tabsShowingPopup.add(tabId);
    onPopupShown(message.isNewLead);
  }

  if (message.type === 'LEAD_POPUP_GONE' && tabId) {
    tabsShowingPopup.delete(tabId);
    onPopupGone();
  }

  if (message.type === 'TEST_ALARM') {
    onPopupShown(true); // test = new lead maano
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'STOP_ALARM') {
    stopEverything();
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'GET_STATUS') {
    getCountData().then((data) => {
      sendResponse({
        alarmActive: isAlarmActive,
        count: data.count,
        date: data.date
      });
    });
    return true; // async
  }

  return true;
});

// Tab close hone par cleanup
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabsShowingPopup.has(tabId)) {
    tabsShowingPopup.delete(tabId);
  }
});

// Notification click = stop + Zoho tab focus
chrome.notifications.onClicked.addListener((notifId) => {
  if (notifId === NOTIF_ID) {
    stopEverything();
    chrome.tabs.query({
      url: ["https://*.zoho.com/*", "https://*.zohocrm.com/*", "https://*.zoho.in/*"]
    }, (tabs) => {
      if (tabs[0]) {
        chrome.windows.update(tabs[0].windowId, { focused: true });
        chrome.tabs.update(tabs[0].id, { active: true });
      }
    });
  }
});
