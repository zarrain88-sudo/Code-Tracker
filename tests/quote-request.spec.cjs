const { expect, test } = require('@playwright/test');

const customer = {
  name: 'Jamie Example',
  email: 'jamie@example.com',
  service: 'AC repair',
  message: 'The demo air conditioner runs but does not cool.',
};

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2025-01-01T12:00:00Z') });
  await page.goto('/');
});

async function submitQuote(page) {
  await page.getByLabel('Name', { exact: true }).fill(customer.name);
  await page.getByLabel('Email', { exact: true }).fill(customer.email);
  await page.getByLabel('Service needed').selectOption(customer.service);
  await page.getByLabel('Short message').fill(customer.message);
  await page.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(page.getByRole('status')).toHaveText('Quote request saved.');
  await page.getByRole('button', { name: 'Owner View' }).click();
  return page.locator('article').filter({
    has: page.getByRole('heading', { name: customer.name, exact: true }),
  });
}

async function fillQuote(page, name, message = 'Need a service visit.') {
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(`${name.toLowerCase().replaceAll(' ', '.')}@example.com`);
  await page.getByLabel('Service needed').selectOption(customer.service);
  await page.getByLabel('Short message').fill(message);
}

test('TC-01 valid inquiry persists, reports success, and resets the form', async ({ page }) => {
  await fillQuote(page, 'TC01 Customer');
  await page.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(page.getByRole('status')).toHaveText('Quote request saved.');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Short message', { exact: true })).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Submit quote request' })).toBeEnabled();
  await page.reload();
  await page.getByRole('button', { name: 'Owner View' }).click();
  await expect(page.getByRole('heading', { name: 'TC01 Customer', exact: true })).toBeVisible();
});

test('TC-02 missing required field shows validation and persists no record', async ({ page }) => {
  await page.getByLabel('Name', { exact: true }).fill('TC02 Customer');
  await page.getByLabel('Email', { exact: true }).fill('tc02@example.com');
  await page.getByLabel('Service needed').selectOption(customer.service);
  await page.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(page.getByRole('status')).toHaveText('Please complete all required fields.');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('TC02 Customer');
  expect(await page.evaluate(() => localStorage.getItem('quote-request-tracker'))).toBeNull();
  await page.reload();
  await page.getByRole('button', { name: 'Owner View' }).click();
  await expect(page.locator('article')).toHaveCount(0);
});

test('TC-03 rapid double submission persists exactly one row', async ({ page }) => {
  await fillQuote(page, 'TC03 Customer');
  await page.evaluate(() => {
    const form = document.querySelector('form');
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(page.getByRole('status')).toHaveText('Quote request saved.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('quote-request-tracker')).length)).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Owner View' }).click();
  await expect(page.locator('article')).toHaveCount(1);
});

test('submitted request appears as New in Owner View and survives refresh', async ({ page }) => {
  const request = await submitQuote(page);
  await expect(request.getByText('New', { exact: true })).toBeVisible();
  await expect(request.getByText(customer.email, { exact: false })).toBeVisible();
  await expect(request.getByText(customer.service, { exact: false })).toBeVisible();
  await expect(request.getByText(customer.message, { exact: true })).toBeVisible();
  await expect(page.locator('#owner-alert')).toHaveText(`Demo alert: New quote request from ${customer.name}.`);

  await page.reload();
  await page.getByRole('button', { name: 'Owner View' }).click();
  await expect(request.getByText('New', { exact: true })).toBeVisible();
  await expect(request.getByText(customer.message, { exact: true })).toBeVisible();
});

test('a New request becomes Follow-up Due after advancing the clock by 31 seconds', async ({ page }) => {
  const request = await submitQuote(page);
  const badge = request.getByText('Follow-up Due', { exact: true });
  await expect(badge).toBeHidden();
  await page.clock.fastForward(31_000);
  await expect(badge).toBeVisible();
  await expect(request.getByText('New', { exact: true })).toBeVisible();
});

test('Mark Contacted clears the reminder and changes the status to Contacted', async ({ page }) => {
  const request = await submitQuote(page);
  const badge = request.getByText('Follow-up Due', { exact: true });
  await page.clock.fastForward(31_000);
  await expect(badge).toBeVisible();
  await request.getByRole('button', { name: 'Mark Contacted' }).click();
  await expect(request.getByText('Contacted', { exact: true })).toBeVisible();
  await expect(request.getByText('New', { exact: true })).toBeHidden();
  await expect(badge).toBeHidden();
});

test('demo is responsive and keeps submitted sample data in the browser', async ({ page }) => {
  await expect(page.getByText('HVAC demo · Use fake information only.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const networkWrites = [];
  page.on('request', request => {
    if (request.method() !== 'GET' || ['xhr', 'fetch'].includes(request.resourceType())) {
      networkWrites.push(request.url());
    }
  });
  const request = await submitQuote(page);
  await expect(request).toBeVisible();
  expect(networkWrites).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('two open owner tabs preserve requests saved by the other tab', async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await Promise.all([first.goto('/'), second.goto('/')]);

  await first.getByLabel('Name', { exact: true }).fill('First Customer');
  await first.getByLabel('Email', { exact: true }).fill('first@example.com');
  await first.getByLabel('Service needed').selectOption(customer.service);
  await first.getByLabel('Short message').fill('First request');
  await first.getByRole('button', { name: 'Submit quote request' }).click();

  await second.getByLabel('Name', { exact: true }).fill('Second Customer');
  await second.getByLabel('Email', { exact: true }).fill('second@example.com');
  await second.getByLabel('Service needed').selectOption(customer.service);
  await second.getByLabel('Short message').fill('Second request');
  await second.getByRole('button', { name: 'Submit quote request' }).click();
  await second.getByRole('button', { name: 'Owner View' }).click();
  await expect(second.locator('article')).toHaveCount(2);

  await first.getByRole('button', { name: 'Owner View' }).click();
  await expect(first.locator('article')).toHaveCount(2);
  await expect(first.getByText('Second Customer', { exact: true })).toBeVisible();
  await context.close();
});

test('corrupt stored bytes remain untouched and show no saved-state success', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('quote-request-tracker', '{corrupt'));
  await page.goto('/');
  await expect(page.locator('#error')).toHaveText('Saved requests could not be loaded.');
  await expect(page.getByRole('button', { name: 'Submit quote request' })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('quote-request-tracker'))).toBe('{corrupt');
});

test('stale tab cannot revert Contacted when another record is added', async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto('/');
  await fillQuote(first, 'Contacted Customer', 'First request');
  await first.getByRole('button', { name: 'Submit quote request' }).click();
  await second.goto('/');
  await first.getByRole('button', { name: 'Owner View' }).click();
  await first.getByRole('button', { name: 'Mark Contacted' }).click();
  await expect(first.getByText('Contacted', { exact: true })).toBeVisible();
  await fillQuote(second, 'Added Customer', 'Second request');
  await second.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(first.getByRole('heading', { name: 'Added Customer', exact: true })).toBeVisible();
  await expect(first.getByRole('heading', { name: 'Contacted Customer', exact: true }).locator('..').getByText('Contacted', { exact: true })).toBeVisible();
  await context.close();
});

test('failed storage write preserves input and shows a clear error', async ({ page }) => {
  await page.addInitScript(() => {
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'quote-request-tracker' && value !== '[]') throw new Error('blocked for test');
      return originalSetItem.call(this, key, value);
    };
  });
  await page.goto('/');
  await fillQuote(page, 'Write Failure Customer', 'Keep this text');
  await page.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(page.locator('#error')).toHaveText('Changes could not be saved in this browser.');
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Write Failure Customer');
  await expect(page.getByLabel('Short message', { exact: true })).toHaveValue('Keep this text');
  await expect(page.getByRole('button', { name: 'Submit quote request' })).toBeEnabled();
});

test('Web Lock serializes overlapping saves without duplicates or loss', async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await Promise.all([first.goto('/'), second.goto('/')]);
  await first.evaluate(() => {
    if (!navigator.locks?.request) throw new Error('Web Locks API unavailable');
    window.__lockAcquired = false;
    window.__releaseWriteLock = null;
    window.__heldWriteLock = navigator.locks.request('quote-request-tracker:write', async () => {
      window.__lockAcquired = true;
      await new Promise((resolve) => { window.__releaseWriteLock = resolve; });
    });
  });
  await first.waitForFunction(() => window.__lockAcquired === true);
  await fillQuote(first, 'Overlap First', 'First overlap request');
  await fillQuote(second, 'Overlap Second', 'Second overlap request');
  await Promise.all([
    first.getByRole('button', { name: 'Submit quote request' }).click(),
    second.getByRole('button', { name: 'Submit quote request' }).click(),
  ]);
  await first.evaluate(() => window.__releaseWriteLock());
  await first.evaluate(() => window.__heldWriteLock);
  await expect(first.getByRole('status')).toHaveText('Quote request saved.');
  await expect(second.getByRole('status')).toHaveText('Quote request saved.');
  expect(await first.evaluate(() => JSON.parse(localStorage.getItem('quote-request-tracker')).map((item) => item.name).sort())).toEqual(['Overlap First', 'Overlap Second']);
  await context.close();
});

test('invalid email blocks submission despite novalidate', async ({ page }) => {
  await page.goto('/');
  await fillQuote(page, 'Invalid Email', 'Example');
  await page.getByLabel('Email', { exact: true }).fill('not-an-email');
  await page.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(page.getByRole('status')).toHaveText('Please enter a valid email address.');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('quote-request-tracker') ?? '[]'))).toEqual([]);
});

test('queued stale submit cannot undo a Contacted update', async ({ browser }) => {
  const context = await browser.newContext();
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto('/');
  await fillQuote(first, 'Existing Inquiry', 'First request');
  await first.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(first.getByRole('status')).toHaveText('Quote request saved.');
  await second.goto('/');
  await first.getByRole('button', { name: 'Owner View' }).click();
  await first.evaluate(() => {
    window.heldLock = navigator.locks.request('quote-request-tracker:write', async () => {
      await new Promise(resolve => { window.releaseLock = resolve; });
    });
  });
  await first.waitForFunction(() => !!window.releaseLock);
  await first.getByRole('button', { name: 'Mark Contacted' }).click();
  await fillQuote(second, 'New Inquiry', 'Second request');
  await second.getByRole('button', { name: 'Submit quote request' }).click();
  await expect(second.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  await first.evaluate(() => window.releaseLock());
  await expect(second.getByRole('status')).toHaveText('Quote request saved.');
  const records = await first.evaluate(() => JSON.parse(localStorage.getItem('quote-request-tracker')));
  expect(records).toHaveLength(2);
  expect(records.find(r => r.name === 'Existing Inquiry').status).toBe('Contacted');
  await context.close();
});
