// Zoho CRM New Lead Alarm - Content Script v6
// Sirf DETECT karta hai. Sound background.js se bajta hai - single source.
// Ye script lightweight hai, koi heavy audio code yahan nahi.

let lastReportedState = false;

function isPopupVisible() {
  const bodyText = document.body?.innerText || '';
  return bodyText.includes('time to call') && (bodyText.includes('Lead') || bodyText.includes('ATC'));
}

function reportState() {
  const popupVisible = isPopupVisible();
  if (popupVisible !== lastReportedState) {
    lastReportedState = popupVisible;
    chrome.runtime.sendMessage({
      type: popupVisible ? 'LEAD_POPUP_SHOWN' : 'LEAD_POPUP_GONE',
      tabId: null // background apne sender.tab.id se le lega
    }).catch(() => {}); // background na mile toh silently ignore
  }
}

// Lightweight observer - debounced
let debounceTimer = null;
const observer = new MutationObserver(() => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(reportState, 250);
});

if (document.body) {
  observer.observe(document.body, { childList: true, subtree: true });
  reportState(); // initial check
}

// Halka backup check - har 3 second (heavy nahi)
setInterval(reportState, 3000);

// Background se STOP_ALARM aaye toh kuch karne ki zaroorat nahi -
// sound toh background mein hi bajta/rukta hai. Bas yaha state sync rakho agar popup khud close ho gaya.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'PING') {
    sendResponse({ alive: true });
  }
});
