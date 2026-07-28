const dot = document.getElementById('dot');
const statusText = document.getElementById('statusText');
const countNum = document.getElementById('countNum');
const countDate = document.getElementById('countDate');
const testBtn = document.getElementById('testBtn');
const stopBtn = document.getElementById('stopBtn');

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${d} ${months[parseInt(m)-1]} ${y}`;
}

function refreshStatus() {
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (!res) return;

    // Counter
    const c = res.count || 0;
    countNum.textContent = c;
    countNum.className = 'counter-number' + (c > 0 ? ' has-leads' : '');
    countDate.textContent = formatDate(res.date);

    // Alarm status
    if (res.alarmActive) {
      dot.classList.add('active');
      statusText.textContent = '🚨 Alarm baj raha hai!';
    } else {
      dot.classList.remove('active');
      statusText.textContent = 'Monitoring active';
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
    statusText.textContent = 'Alarm band kar diya ✅';
    dot.classList.remove('active');
    setTimeout(refreshStatus, 1500);
  });
});
