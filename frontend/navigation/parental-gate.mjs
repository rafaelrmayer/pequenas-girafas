// A local parental gate, not identity verification or authentication.
export function setupParentalGate({stopAudio}) {
  const dialog = document.getElementById('parental-gate');
  const form = document.getElementById('parental-gate-form');
  const question = document.getElementById('parental-gate-question');
  const answer = document.getElementById('parental-gate-answer');
  const feedback = document.getElementById('parental-gate-feedback');
  let pending = null, expected, previousFocus;

  function finish(allowed) {
    if (!pending) return;
    const resolve = pending;
    pending = null;
    expected = undefined;
    answer.value = '';
    feedback.textContent = '';
    dialog.close();
    if (previousFocus?.isConnected && !previousFocus.closest('[hidden]')) previousFocus.focus({preventScroll:true});
    previousFocus = null;
    resolve(allowed);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!pending) return;
    if (answer.value.trim() !== String(expected)) {
      feedback.textContent = 'Confira a soma e tente novamente ou volte às atividades.';
      answer.focus();
      return;
    }
    finish(true);
  });
  document.getElementById('parental-gate-cancel').addEventListener('click', () => finish(false));
  dialog.addEventListener('cancel', event => {event.preventDefault();finish(false);});

  function request(purpose) {
    if (pending) return Promise.resolve(false);
    stopAudio();
    const a = 12 + Math.floor(Math.random() * 19);
    const b = 3 + Math.floor(Math.random() * 7);
    expected = a + b;
    question.textContent = a + ' + ' + b + ' = ?';
    document.getElementById('parental-gate-purpose').textContent = purpose;
    feedback.textContent = '';
    answer.value = '';
    previousFocus = document.activeElement;
    return new Promise(resolve => {
      pending = resolve;
      dialog.showModal();
      answer.focus();
    });
  }

  return {request, cancel: () => finish(false)};
}
