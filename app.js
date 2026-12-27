const storageKey = 'quote-request-tracker';
const followUpDelay = 30_000;
const form = document.querySelector('form');
const formStatus = document.querySelector('#form-status');
const alert = document.querySelector('#owner-alert');
const errorMessage = document.querySelector('#error');
const list = document.querySelector('#requests');
const template = document.querySelector('#request-template');
let requests = [];

try {
  requests = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (!Array.isArray(requests)) throw new Error('Invalid request list');
} catch {
  requests = [];
  errorMessage.textContent = 'Saved requests could not be loaded.';
  form.querySelector('button').disabled = true;
}

function saveRequests(updatedRequests) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(updatedRequests));
  } catch {
    errorMessage.textContent = 'Changes could not be saved in this browser.';
    return false;
  }
  requests = updatedRequests;
  errorMessage.textContent = '';
  return true;
}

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
      button.addEventListener('click', () => {
        const updated = requests.map((item) => item.id === request.id
          ? { ...item, status: 'Contacted' }
          : item);
        if (saveRequests(updated)) {
          renderRequests();
          const status = list.children[updated.findIndex((item) => item.id === request.id)]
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

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  const request = {
    id: crypto.randomUUID(),
    name: fields.name.trim(),
    email: fields.email.trim(),
    service: fields.service,
    message: fields.message.trim(),
    status: 'New',
    createdAt: Date.now(),
  };
  if (!request.name || !request.message) {
    formStatus.textContent = 'Enter a name and short message.';
    return;
  }
  if (!saveRequests([request, ...requests])) return;
  form.reset();
  formStatus.textContent = 'Quote request saved.';
  alert.textContent = `Demo alert: New quote request from ${request.name}.`;
  renderRequests();
});

renderRequests();
setInterval(updateReminders, 250);
