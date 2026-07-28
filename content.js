// Content Script v7
// Popup detect karta hai aur type bhi batata hai: 'new_lead' ya 'other'

let lastState = false;
let debounceTimer = null;

function getPopupInfo() {
  const bodyText = document.body?.innerText || '';

  // Koi bhi "time to call" popup hai?
  const hasPopup = bodyText.includes('time to call') &&
    (bodyText.includes('Lead') || bodyText.includes('ATC'));

  if (!hasPopup) return { visible: false, isNewLead: false };

  // "New Leads" specifically likha hai popup mein?
  const isNewLead = bodyText.includes('New Leads');

  return { visible: true, isNewLead };
}

function reportState() {
  const { visible, isNewLead } = getPopupInfo();

  if (visible !== lastState) {
    lastState = visible;
    chrome.runtime.sendMessage({
      type: visible ? 'LEAD_POPUP_SHOWN' : 'LEAD_POPUP_GONE',
      isNewLead: isNewLead
    }).catch(() => {});
  }
}

// Debounced MutationObserver
const observer = new MutationObserver(() => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(reportState, 250);
});

if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true });
  reportState();
}

// Backup check har 3 second
setInterval(reportState, 3000);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'PING') sendResponse({ alive: true });
});
