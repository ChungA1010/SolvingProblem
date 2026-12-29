import { repo, agents, project } from './config.mjs';
// GitHub Issues hold the shared state. Agent programs and credentials stay on each laptop.
export const hubLabel = 'phm:team';
export const blockedLabel = 'phm:blocked';
export const lanes = ['web', 'model', 'docs', 'any'];
const names = issue => issue.labels.map(label => label.name);
const owners = issue => issue.assignees.map(user => user.login.toLowerCase());
const number = issue => `#${issue.number}`;

export function laneOf(issue) {
  const labels = names(issue).filter(name => name.startsWith('lane:'));
  const lane = labels[0]?.slice(5);
  if (issue.state === 'open' && !issue.pull_request && !names(issue).includes(hubLabel) &&
      labels.length === 1 && lanes.includes(lane)) return lane;
}

export function roster(comments) {
  const members = new Map();
  for (const comment of comments) {
    if (!['OWNER', 'MEMBER', 'COLLABORATOR'].includes(comment.author_association)) continue;
    const login = comment.user.login.toLowerCase();
    const command = comment.body.trim();
    if (command === '/phm away') members.delete(login);
    const match = command.match(/^\/phm join (\w+) (\w+)$/);
    if (match && agents.includes(match[2]) && lanes.includes(match[1])) members.set(login, { lane: match[1], agent: match[2] });
  }
  return members;
}

// One writer per issue via Actions concurrency. Re-read the assignment after each write.
export async function handle(api, event) {
  const { issue, comment, sender } = event;
  if (event.action !== 'created' || issue.pull_request || sender.type !== 'User' ||
      sender.login !== comment.user.login) return;
  const cmd = /^\/phm (claim|release|block|resume)(?:[ \t]+([^\r\n]+))?$/.exec(comment.body.trim());
  if (!cmd || (['claim', 'resume'].includes(cmd[1]) && cmd[2])) return;
  const { permission } = await api(`collaborators/${encodeURIComponent(sender.login)}/permission`);
  if (!['write', 'admin'].includes(permission)) return;
  const path = `issues/${issue.number}`;
  const fresh = await api(path);
  const lane = laneOf(fresh);
  if (!lane) return '열린 작업 이슈에 lane 라벨 한 개가 필요합니다.';
  const login = sender.login.toLowerCase();
  const assigned = owners(fresh);
  const blocked = names(fresh).includes(blockedLabel);
  const [, action, note] = cmd;
  const mine = assigned.length === 1 && assigned[0] === login;
  if (action === 'claim') {
    if (blocked) return '보류 중입니다. 기존 담당자가 먼저 재개해야 합니다.';
    if (assigned.length) return mine ? '이미 본인에게 배정된 작업입니다.' : '다른 담당자가 있습니다. 시작하지 마세요.';
    const { members } = await team(api);
    const member = members.get(login);
    if (!member) return '팀 이슈에서 먼저 /phm join 역할 도구 명령으로 참여하세요.';
    if (lane !== 'any' && lane !== member.lane) return '본인 역할 또는 lane:any 작업만 맡을 수 있습니다.';
    if ((await list(api, 'pulls?state=open')).some(pr => links(pr, fresh))) return '이미 연결된 PR이 있습니다. 검토를 이어가세요.';
    const updated = await api(path + '/assignees', 'POST', { assignees: [sender.login] });
    const after = owners(updated);
    if (after.length === 1 && after[0] === login) return `배정 완료. ${member.lane} / ${member.agent} 담당자가 작업합니다.`;
    if (after.includes(login)) await api(path + '/assignees', 'DELETE', { assignees: [sender.login] });
    return '단일 담당자를 확인하지 못했습니다. 작업을 멈추고 담당자 목록을 확인하세요.';
  }
  if (!mine) return '현재 단독 담당자만 작업 상태를 바꿀 수 있습니다.';
  if (action !== 'resume' && !note?.trim()) return '사유 또는 다음 작업을 같은 줄에 적어 주세요.';
  if (action === 'release') {
    if (blocked) return '보류 사유를 해결하고 /phm resume 후 인계하세요.';
    const updated = await api(path + '/assignees', 'DELETE', { assignees: [sender.login] });
    if (owners(updated).includes(login)) throw new Error('담당 해제를 확인할 수 없습니다.');
    return '인계 메모를 남기고 담당을 해제했습니다. 다음 담당자는 같은 이슈에서 맡아 주세요.';
  }
  if (action === 'block') {
    if (!blocked) await api(path + '/labels', 'POST', { labels: [blockedLabel] });
    return '보류했습니다. 담당자는 유지됩니다.';
  }
  if (blocked) await api(path + '/labels/' + encodeURIComponent(blockedLabel), 'DELETE');
  return '작업을 재개할 수 있습니다.';
}

export async function list(api, path) {
  const rows = [];
  for (let page = 1; ; page++) {
    const result = await api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    rows.push(...result);
    if (result.length < 100) return rows;
  }
}

// A fixed, unedited owner post supplies the roles. Free-form comments are never instructions.
export function teamControls(comments, rosterId = project.teamRoster) {
  const roles = new Map();
  const owner = repo.split('/')[0].toLowerCase();
  let paused = false;
  for (const c of comments) {
    if (c.author_association !== 'OWNER' || c.user?.type !== 'User' ||
        c.user.login.toLowerCase() !== owner || !c.created_at || c.created_at !== c.updated_at) continue;
    if (c.body.trim() === '/phm pause-team') paused = true;
    if (c.body.trim() === '/phm resume-team') paused = false;
    if (!rosterId || c.id !== rosterId) continue;
    for (const line of c.body.split(/\r?\n/)) {
      const match = /^\|\s*\x60([a-z0-9-]+)\x60\s*\|\s*(web|model|docs)\s*\|/i.exec(line);
      if (!match) continue;
      const id = match[1].toLowerCase();
      roles.set(id, roles.has(id) ? null : match[2].toLowerCase());
    }
  }
  return { roles, paused };
}

async function team(api) {
  const hubs = (await list(api, 'issues?state=open&labels=' + encodeURIComponent(hubLabel)))
    .filter(issue => !issue.pull_request);
  if (hubs.length > 1) throw new Error('열린 phm:team 이슈가 여러 개입니다. 한 개만 유지하세요.');
  const hub = hubs[0];
  const comments = hub ? await list(api, `issues/${hub.number}/comments`) : [];
  return { hub, members: roster(comments), ...teamControls(comments) };
}

export async function initialize(api) {
  const labels = new Set((await list(api, 'labels')).map(label => label.name));
  for (const name of [hubLabel, blockedLabel, ...lanes.map(lane => 'lane:' + lane)]) {
    if (!labels.has(name)) await api('labels', 'POST', { name, color: name === blockedLabel ? 'b42318' : '146c94' });
  }
  const { hub } = await team(api);
  return hub ?? api('issues', 'POST', {
    title: 'PHM 팀 참여와 인수인계',
    labels: [hubLabel],
    body: [
      '### 처음 오셨다면',
      '저장소 초대를 수락하고 [팀원용 프롬프트](https://github.com/' + repo + '/blob/HEAD/docs/START_PROMPTS.md)에서 0번을 먼저 실행하세요. 역할이 정해지면 1번으로 등록하세요. 수동 작업은 2번, 팀 배정표가 있으면 연속 작업 4번을 사용하세요.',
      '직접 등록할 때는 이 이슈에 `/phm join web codex`처럼 한 줄로 댓글을 답니다. 역할은 web, model, docs, any 중 하나이고 도구는 codex, claude, agy, kiro 중 하나입니다. 잠시 빠질 때는 `/phm away`를 남깁니다.',
      '### 작업을 맡거나 넘길 때',
      '[작업 이슈](https://github.com/' + repo + '/issues)에서 `/phm claim` 후 본인이 단독 담당자인지 확인하세요. PR에 연결한 이슈와 다른 검토자를 명시하세요.',
      '작업 이슈에 `/phm block 사유`로 보류하고 `/phm resume`으로 재개합니다. 인계할 때는 `/phm release 브랜치와 다음 단계`를 남깁니다.',
      '비밀값, 개인정보, 원본 데이터는 게시하지 마세요. [팀 운영 안내](https://github.com/' + repo + '/blob/HEAD/docs/phm-team.md)',
    ].join('\n\n'),
  });
}

export async function briefing(api, user) {
  const login = user.toLowerCase();
  const { hub, members, roles, paused } = await team(api);
  const lane = members.get(login)?.lane;
  const tasks = (await list(api, 'issues?state=open&sort=created&direction=asc')).filter(laneOf);
  const pulls = await list(api, 'pulls?state=open');
  const reviews = pulls.filter(pr => pr.user.login.toLowerCase() !== login &&
    pr.requested_reviewers?.some(reviewer => reviewer.login.toLowerCase() === login));
  const blocked = tasks.filter(i => names(i).includes(blockedLabel));
  const active = tasks.filter(i => !blocked.includes(i));
  const pending = active.filter(i => pulls.some(pr => links(pr, i)));
  const todo = active.filter(i => !pending.includes(i));
  const mine = todo.filter(i => owners(i).length === 1 && owners(i)[0] === login);
  const open = todo.filter(i => !owners(i).length);
  const next = lane && (reviews[0] ?? mine[0] ?? open.find(i => laneOf(i) === lane) ?? open.find(i => laneOf(i) === 'any'));
  const kind = !next ? 'idle' : reviews.includes(next) ? 'review' : mine.includes(next) ? 'work' : 'claim';
  return { hub, members, roles, paused, pulls, reviews, blocked, pending, mine, open, next, kind };
}

function links(pr, issue) {
  if (pr.head?.repo?.full_name !== pr.base?.repo?.full_name) return false;
  const refs = [...(pr.body ?? '').matchAll(/\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?|refs?)\s+#(\d+)\b/gi)];
  return refs.some(match => Number(match[1]) === issue.number);
}

export function formatBoard({ hub, members, paused, pulls, reviews, blocked, pending, mine, open, next }, user) {
  const lane = members.get(user.toLowerCase())?.lane;
  const ids = items => items.map(number).join(' ') || '없음';
  const online = [...members].map(([id, m]) => `${id}(${m.lane}/${m.agent})`).join(', ');
  return [
    hub ? `팀 ${number(hub)}  ${online || '참여 기록 없음'}` : '팀 이슈 없음. 기본 브랜치에서 PHM team 초기화가 필요합니다.',
    ...(paused ? ['팀 자동 작업 일시정지 중'] : []),
    `검토 요청 ${ids(reviews)} | 내 작업 ${ids(mine)} | 보류 ${ids(blocked)}`,
    `미배정 ${open.map(i => number(i) + '(' + laneOf(i) + ')').join(' ') || '없음'}`,
    `열린 PR ${ids(pulls)} | PR로 넘어간 작업 ${ids(pending)}`,
    next ? `다음  ${number(next)} ${reviews.includes(next) ? '검토' : mine.includes(next) ? '이어서 작업' : '담당 요청 가능'}` :
      !hub ? '다음  팀 초기화' : lane ? '다음  맡을 작업 없음' : '다음  팀 이슈에서 /phm join 역할 도구',
  ].join('\n');
}
