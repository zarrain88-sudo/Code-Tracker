# Code-Tracker — Quote Request Tracker

A small HVAC quote-request portfolio demo with Customer and Owner views, browser-local persistence, a timed follow-up reminder, Contacted status, multi-tab synchronization and guarded submissions.

[Open the public demo](https://shahzu-quote-tracker-demo.malik-shahza-9268.chatgpt.site)

Use fake information only. There is no backend, CRM, authentication, email/SMS delivery, or shared database. Web Locks serialize writes when supported; the fallback merge is not a substitute for a server-side database. This is an independent portfolio demo, not a client deployment.

## Run locally

Requires Node.js 22 (or compatible newer version).

```sh
npm ci
npm start
```

Open http://127.0.0.1:4173. Stop the server before running tests.

```sh
npx playwright install chromium --only-shell
npm test
```

On Windows, the installed Microsoft Edge can be used with `$env:PLAYWRIGHT_CHANNEL='msedge'` in PowerShell. On Linux, an installed Chromium browser can be selected with `PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium npm test` if the executable is present and compatible.

## Automated QA evidence

The public v2 source was deployed on 31 December 2026. On 1 January 2027, the saved release package passed **28/28** Playwright scenarios (14 tests in each of two Chromium viewport configurations) in an isolated local HTTP-server test with Playwright 1.56.1 and Chromium Headless Shell 141.0.7390.37. The desktop and mobile configurations are simulated browser viewports, not a physical phone test.

Coverage includes valid inquiry persistence and form reset, required and invalid-email validation, double submission, follow-up timer, Contacted status, responsive layout, concurrent tabs, corrupted storage, failed writes, Web Lock serialization, and a queued stale submission that must not undo a Contacted update.

GitHub Actions runs the suite on main pushes, pull requests, and manual dispatch. See the [Actions tab](https://github.com/zarrain88-sudo/Code-Tracker/actions) for the status of a particular commit. Earlier CI runs tested the earlier source, not v2.
