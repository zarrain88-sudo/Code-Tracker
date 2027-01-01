const storageKey = 'quote-request-tracker';
const followUpDelay = 30_000;
const form = document.querySelector('form');
const formStatus = document.querySelector('#form-status');
const alert = document.querySelector('#owner-alert');
const errorMessage = document.querySelector('#error');
const list = document.querySelector('#requests');
const template = document.querySelector('#request-template');
const submitButton = form.querySelector('button[type="submit"]');
let requests = [];
let isSubmitting = false;

function loadStoredRequests() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(stored)) throw new Error('Invalid request list');
    return stored;
  } catch {
    return null;
  }
}

try {
  const stored = loadStoredRequests();
  if (!stored) throw new Error('Invalid request list');
  requests = stored;
} catch {
  requests = [];
  errorMessage.textContent = 'Saved requests could not be loaded.';
  form.querySelector('button').disabled = true;
}

async function saveRequests(updatedRequests) {
  const write = async () => {
    // Re-read inside the lock, then merge and write. This prevents a queued
    // second tab from applying a stale snapshot after the first tab commits.
    const latest = loadStoredRequests();
    if (latest === null) throw new Error('Saved requests could not be loaded.');
    const merged = new Map(latest.map((item) => [item.id, item]));
    for (const item of updatedRequests) merged.set(item.id, item);
    const next = [...merged.values()].sort((a, b) => a.createdAt - b.createdAt);
    localStorage.setItem(storageKey, JSON.stringify(next));
    return next;
  };

  try {
    const next = navigator.locks?.request
      ? await navigator.locks.request(`${storageKey}:write`, write)
      : await write();
    requests = next;
    errorMessage.textContent = '';
    return true;
  } catch {
    errorMessage.textContent = 'Changes could not be saved in this browser.';
    return false;
  }
}

window.addEventListener('storage', (event) => {
  if (event.key !== storageKey) return;
  const latest = loadStoredRequests();
  if (!latest) return;
  requests = latest;
  renderRequests();
});

function updateReminders() {
  const now = Date.now();
  for (const badge of list.querySelectorAll('.due')) {
    badge.hidden = now < Number(badge.dataset.dueAt);
  }
}

function renderRequests() {
  list.replaceChildren();
  document.querySelector('#empty').hidden = requests.length > 0;
  for (const request of requests) {
    const card = template.content.cloneNode(true);
    const contacted = request.status === 'Contacted';
    card.querySelector('h3').textContent = request.name;
    card.querySelector('.contact').textContent = `${request.service} · ${request.email}`;
    card.querySelector('.message').textContent = request.message;
    card.querySelector('.request-status').textContent = request.status;
    const due = card.querySelector('.due');
    const button = card.querySelector('button');
    if (contacted) {
      due.remove();
      button.remove();
    } else {
      due.dataset.dueAt = request.createdAt + followUpDelay;
      button.addEventListener('click', async () => {
        const updated = { ...request, status: 'Contacted' };
        if (await saveRequests([updated])) {
          renderRequests();
          const status = list.children[requests.findIndex((item) => item.id === request.id)]
            .querySelector('.request-status');
          status.tabIndex = -1;
          status.focus();
        }
      });
    }
    list.append(card);
  }
  updateReminders();
}

const viewButtons = document.querySelectorAll('[data-view]');
for (const button of viewButtons) {
  button.addEventListener('click', () => {
    for (const viewButton of viewButtons) {
      const selected = viewButton === button;
      viewButton.setAttribute('aria-pressed', String(selected));
      document.getElementById(viewButton.dataset.view).hidden = !selected;
    }
    updateReminders();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isSubmitting) return;
  const fields = Object.fromEntries(new FormData(form));
  const missing = ['name', 'email', 'service', 'message'].filter((field) => !String(fields[field] ?? '').trim());
  if (missing.length) {
    formStatus.textContent = 'Please complete all required fields.';
    form.querySelector(`[name="${missing[0]}"]`).focus();
    return;
  }
  if (!form.elements.email.validity.valid) {
    formStatus.textContent = 'Please enter a valid email address.';
    form.elements.email.focus();
    return;
  }
  const request = {
    id: crypto.randomUUID(),
    name: fields.name.trim(),
    email: fields.email.trim(),
    service: fields.service,
    message: fields.message.trim(),
    status: 'New',
    createdAt: Date.now(),
  };
  isSubmitting = true;
  submitButton.disabled = true;
  submitButton.setAttribute('aria-busy', 'true');
  submitButton.textContent = 'Saving…';
  try {
    if (!await saveRequests([request])) return;
    form.reset();
    formStatus.textContent = 'Quote request saved.';
    alert.textContent = `Demo alert: New quote request from ${request.name}.`;
    renderRequests();
  } finally {
    isSubmitting = false;
    submitButton.disabled = false;
    submitButton.removeAttribute('aria-busy');
    submitButton.textContent = 'Submit quote request';
  }
});

renderRequests();
setInterval(updateReminders, 250);
