import { repo } from './config.mjs';
import { readFileSync } from 'node:fs';
import { briefing, formatBoard, handle, initialize } from './team.mjs';

const [command, login] = process.argv.slice(2);
const automated = command === 'action' && process.env.GITHUB_ACTIONS === 'true';
if (automated && process.env.GITHUB_REPOSITORY?.toLowerCase() !== repo.toLowerCase()) throw new Error('Repository mismatch');

async function api(path, method = 'GET', data) {
  if (!automated && method !== 'GET') throw new Error('Local board is read-only.');
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'phm-team' };
  if (automated) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    method, headers, body: JSON.stringify(data), signal: AbortSignal.timeout(15000), redirect: 'error',
  });
  if (!res.ok) throw new Error(`GitHub ${method} ${path} failed (${res.status})`);
  if (res.status !== 204) return res.json();
}

if (command === 'board' && login) {
  console.log(formatBoard(await briefing(api, login), login));
} else if (automated && process.env.GH_TOKEN) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (['workflow_dispatch', 'push'].includes(process.env.GITHUB_EVENT_NAME)) {
    console.log((await initialize(api)).html_url);
  } else if (process.env.GITHUB_EVENT_NAME === 'issue_comment') {
    const result = await handle(api, event);
    if (result) await api(`issues/${event.issue.number}/comments`, 'POST', { body: `@${event.sender.login} ${result}` });
  }
} else {
  throw new Error('Usage: node .github/phm-team/run.mjs board <GitHub login>');
}
