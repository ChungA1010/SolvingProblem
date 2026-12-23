// Run inside the user's existing Codex, Claude Code, Kiro or Antigravity session.
// No second model process, stored tokens, checkout changes, pushes or merges.
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { briefing, formatBoard, lanes } from './team.mjs';

import { repo, agents, verifyOrigin } from './config.mjs';
verifyOrigin(execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }));
const [command = 'status', arg, ...rest] = process.argv.slice(2);

function gh(...args) {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024 }).trim();
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('GitHub CLI가 없습니다. docs/START_PROMPTS.md의 GitHub 연결 방식으로 진행하세요.');
    throw err;
  }
}

const login = gh('api', 'user', '--jq', '.login').toLowerCase();
const api = path => JSON.parse(gh('api', `repos/${repo}/${path}`));
const post = (issue, body) => console.log(gh('issue', 'comment', String(issue.number), '--repo', repo, '--body', body));
const load = () => briefing(api, login);
const show = snapshot => console.log(formatBoard(snapshot, login));

async function next(wait) {
  // Wait only while idle. A caller receives at most one task per invocation.
  for (let attempt = 0; ; attempt++) {
    const state = await load();
    if (!state.members.has(login)) { show(state); return; }
    if (state.kind === 'idle' && wait && attempt < 5) { await sleep(60000); continue; }
    show(state);
    if (state.kind === 'idle') return;
    const n = state.next.number;
    if (state.kind === 'review') {
      console.log(`REVIEW #${n}  gh pr view ${n} --repo ${repo} --comments`);
      return;
    }
    if (state.kind === 'claim') {
      post(state.next, '/phm claim');
      for (let check = 0; check < 15; check++) {
        await sleep(4000);
        const live = api(`issues/${n}`);
        if (live.assignees.length || live.state !== 'open') break;
      }
    }
    const confirmed = await load();
    if (!confirmed.mine.some(issue => issue.number === n)) {
      throw new Error('단독 담당을 확인할 수 없습니다. 작업을 시작하지 말고 status로 확인하세요.');
    }
    console.log(`WORK #${n}  gh issue view ${n} --repo ${repo} --comments`);
    return;
  }
}

if (command === 'next') {
  if (arg && arg !== '--wait') throw new Error('Usage: next [--wait]');
  await next(arg === '--wait');
} else {
  const state = await load();
  if (command === 'status') show(state);
  else if (!state.hub) throw new Error('팀 이슈가 없습니다. 먼저 PHM team을 초기화하세요.');
  else if (command === 'join') {
    if (!lanes.includes(arg) || rest.length !== 1 || !agents.includes(rest[0])) {
      throw new Error('Usage: join <web|model|docs|any> <codex|claude|agy|kiro>');
    }
    const member = state.members.get(login);
    if (member?.lane !== arg || member.agent !== rest[0]) {
      post(state.hub, `/phm join ${arg} ${rest[0]}`);
      const confirmed = (await load()).members.get(login);
      if (confirmed?.lane !== arg || confirmed.agent !== rest[0]) {
        throw new Error('참여 등록을 확인하지 못했습니다. 계정 권한과 팀 이슈의 댓글을 확인하세요.');
      }
    } else show(state);
  } else if (command === 'away') post(state.hub, '/phm away');
  else if (['block', 'release', 'resume'].includes(command)) {
    const note = rest.join(' ').trim();
    const task = [...state.mine, ...state.blocked].find(i => String(i.number) === arg &&
      i.assignees.length === 1 && i.assignees[0].login.toLowerCase() === login);
    if (!task || (command !== 'resume' && !note) || /[\r\n]/.test(note)) {
      throw new Error('본인 이슈 번호와 한 줄 메모를 확인하세요. resume은 번호만 필요합니다.');
    }
    post(task, `/phm ${command}${note ? ' ' + note : ''}`);
  } else throw new Error('Use status, join, next, block, resume, release or away.');
}
