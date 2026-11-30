// AI 반응 — 즉시 달지 않고 1~2시간 뒤 예약 댓글.
// 글 공개 시 알림창에 "몇 시간 후 AI가 댓글을 달 예정"만 안내하고,
// 실제 댓글은 서버 크론(ai-comment-cron)이 지연 후 공개 글에 단다.
const AI_MODES = {
  auto: { label: '🤖 AI 예약 알림' },
  none: { label: 'AI 끄기' },
};

// 언어 설정이 바뀌면 AI 라벨도 다시 그린다
function refreshAiLabel() {
  const labelSpan = document.getElementById('ai-mode-label');
  if (!labelSpan) return;
  const mode = (typeof selectedAIMode !== 'undefined' && selectedAIMode) ? selectedAIMode : 'auto';
  const label = mode === 'none'
    ? (typeof t === 'function' ? t('ai-mode-none') : AI_MODES.none.label)
    : (typeof t === 'function' ? t('ai-mode-auto') : AI_MODES.auto.label);
  labelSpan.textContent = '⏱️ ' + label;
}

let selectedAIMode = 'auto';

function selectAIMode(mode) {
  selectedAIMode = mode;
  document.querySelectorAll('.ai-mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

// 지연 후보: 60 / 90 / 120분 — 글마다 랜덤 (사용자 선택 아님)
const AI_DELAY_STEPS_MIN = [60, 90, 120];

function pickAiDelayMinutes() {
  return AI_DELAY_STEPS_MIN[Math.floor(Math.random() * AI_DELAY_STEPS_MIN.length)];
}

function formatAiDelayLabel(delayMin) {
  if (typeof t === 'function') {
    if (delayMin < 90) return t('ai-delay-1h');
    if (delayMin < 120) return t('ai-delay-90m');
    return t('ai-delay-2h');
  }
  if (delayMin < 90) return '약 1시간 후';
  if (delayMin < 120) return '약 1시간 30분 후';
  return '약 2시간 후';
}

function buildAiScheduleMessage(delayMin) {
  const when = formatAiDelayLabel(delayMin);
  if (typeof t === 'function') return t('ai-schedule-msg', { when });
  return `AI가 ${when} 이 글에 공감 댓글을 달아줘요.\n지금은 바로 달리지 않아요 — 천천히 올게요.`;
}

function closeAIResponse() {
  const el = document.getElementById('ai-response');
  if (el) el.style.display = 'none';
}

// 즉시 생성하지 않고 예약 알림만 표시 (댓글은 서버가 1~2시간 뒤 단다)
// delayMin: 버릴 때 뽑은 랜덤 값 (app.js에서 전달, 서버 ai_due_at와 동일)
function getAIResponse(text, postId, delayMin) {
  if (selectedAIMode === 'none') return;
  const box = document.getElementById('ai-response');
  const responseText = document.getElementById('ai-response-text');
  const labelSpan = document.getElementById('ai-mode-label');
  if (!box || !responseText || !labelSpan) return;

  const delay = Number(delayMin) > 0 ? Number(delayMin) : pickAiDelayMinutes();
  box.style.display = 'block';
  labelSpan.textContent = '⏱️ ' + (typeof t === 'function'
    ? (selectedAIMode === 'none' ? t('ai-mode-none') : t('ai-mode-auto'))
    : AI_MODES[selectedAIMode].label);
  responseText.textContent = buildAiScheduleMessage(delay);

  if (typeof showToast === 'function') {
    const when = formatAiDelayLabel(delay);
    const toastMsg = typeof t === 'function'
      ? t('ai-toast', { when })
      : `🤖 AI가 ${when} 댓글을 달아요`;
    showToast(toastMsg, 'success', 6000);
  }
}
