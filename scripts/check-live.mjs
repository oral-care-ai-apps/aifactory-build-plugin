#!/usr/bin/env node
// Checks that the live app answers after a deploy, for pipelines without a smoke test of their own.
//   node scripts/check-live.mjs <productionUrl> [healthPath]
// Give healthPath without the leading slash (healthz): Git Bash on Windows rewrites /healthz into a
// file path before Node sees it.
// Retries for up to 5 minutes: apps that scale to zero can take a minute or more to wake up.
// Prints JSON: { ok, url, status, attempts, seconds }.
const [base, rawPath = ''] = process.argv.slice(2);
const healthPath = `/${rawPath.replace(/^\/+/, '')}`;
if (!/^https:\/\/[^\s/]+/.test(base ?? '') || !/^\/[\w./-]*$/.test(healthPath)) {
  process.stderr.write('usage: check-live.mjs <https://app-address> [health-path, e.g. healthz]\n');
  process.exit(2);
}
const url = new URL(healthPath, base.endsWith('/') ? base : `${base}/`).href;
const started = Date.now();
const deadline = started + 5 * 60 * 1000;
let attempts = 0;
let status = null;

while (Date.now() < deadline) {
  attempts += 1;
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(60_000) });
    status = res.status;
    await res.body?.cancel();
    // 2xx: up. Other 4xx (sign-in required, not found): waiting won't change it, so stop.
    if (res.ok || (status >= 400 && status < 500 && status !== 408 && status !== 429)) break;
  } catch {
    status = null;
  }
  await new Promise((r) => setTimeout(r, 15_000));
}

const ok = status !== null && status >= 200 && status < 300;
process.stdout.write(JSON.stringify({ ok, url, status, attempts, seconds: Math.round((Date.now() - started) / 1000) }));
// No process.exit(): on Windows it can crash Node while a network handle is still closing.
