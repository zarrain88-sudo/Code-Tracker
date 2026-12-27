# Code-Tracker — Quote Request Tracker

A small HVAC quote-request demo with Customer and Owner views, browser-local persistence, a timed follow-up reminder and a contacted status. All information is synthetic. Do not submit actual customer data. No backend, CRM, email delivery, or authentication is included.

## Run locally

Requires Node.js 22 (or compatible newer version).

```sh
npm ci
npm start
```

Open http://127.0.0.1:4173. Stop the server before running tests.

```sh
npx playwright install chromium
npm test
```

On Windows the installed Microsoft Edge can be used with `$env:PLAYWRIGHT_CHANNEL='msedge'` in PowerShell. On Linux, an installed Chromium executable can be selected with `PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium npm test`.

## Automated tests

Four flows run at desktop and mobile viewports: saved submission survives reload, follow-up appears after 31 seconds, contacted status clears reminder, and responsive layout plus browser-only submission. GitHub Actions runs the suite on main pushes and pull requests targeting main, and supports a manual run. It uses a standard Ubuntu runner and no secrets. Actual CI status is shown in the Actions tab.

This is independent portfolio demo, not a client deployment.
