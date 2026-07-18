const dot = document.getElementById('dot');
const statusText = document.getElementById('statusText');
const testBtn = document.getElementById('testBtn');
const stopBtn = document.getElementById('stopBtn');

// Fast status check - background se direct, no tab queries (instant)
function refreshStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (!res) return;
    if (res.alarmActive) {
      dot.classList.add('active');
      statusText.textContent = `Alarm baj raha hai (${res.activeTabs} tab)`;
    } else {
      dot.classList.remove('active');
      statusText.textContent = 'Sab shaant hai';
    }
  });
}

refreshStatus();

testBtn.addEventListener('click', () => {
  testBtn.disabled = true;
  chrome.runtime.sendMessage({ type: 'TEST_ALARM' }, () => {
    testBtn.disabled = false;
    refreshStatus();
  });
});

stopBtn.addEventListener('click', () => {
  stopBtn.disabled = true;
  chrome.runtime.sendMessage({ type: 'STOP_ALARM' }, () => {
    stopBtn.disabled = false;
    refreshStatus();
  });
});
