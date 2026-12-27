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
