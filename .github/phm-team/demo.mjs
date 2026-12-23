// Offline GitHub fixture. Also used by the tests. No tokens, network or external CLI.
import { pathToFileURL } from 'node:url';
import { blockedLabel, briefing, formatBoard, handle, hubLabel } from './team.mjs';

export function issue(number, ...labels) {
  return { number, state: 'open', labels: labels.map(name => ({ name })), assignees: [] };
}

export function fixture() {
  const hub = issue(1, hubLabel);
  const task = issue(2, 'lane:web');
  const tasks = [task];
  const pulls = [];
  const messages = [];
  const writes = [];
  const labels = [];
  function join(login, body, author_association = 'COLLABORATOR') {
    messages.push({ user: { login }, author_association, body });
  }
  async function api(url, method = 'GET', data) {
    const [path, query] = url.split('?');
    const params = new URLSearchParams(query);
    if (method !== 'GET') writes.push({ method, path, data });
    if (path === 'labels') {
      if (method === 'POST') labels.push(data);
      return labels;
    }
    if (path === 'issues' && method === 'GET') return params.has('labels') ? [hub] : tasks;
    if (path === 'issues/1/comments') {
      const start = (Number(params.get('page')) - 1) * 100;
      return messages.slice(start, start + 100);
    }
    if (path === 'pulls') return pulls;
    if (path.startsWith('collaborators/')) return { permission: path.includes('/guest/') ? 'read' : 'write' };
    if (path === 'issues/2') return structuredClone(task);
    if (path === 'issues/2/assignees') {
      if (method === 'POST') task.assignees.push({ login: data.assignees[0] });
      if (method === 'DELETE') task.assignees = task.assignees.filter(u => !data.assignees.includes(u.login));
      return task;
    }
    if (path === 'issues/2/labels' && method === 'POST') return task.labels.push({ name: data.labels[0] });
    if (path === 'issues/2/labels/' + encodeURIComponent(blockedLabel) && method === 'DELETE') {
      task.labels = task.labels.filter(l => l.name !== blockedLabel);
      return;
    }
    throw new Error(`Unexpected API call ${method} ${url}`);
  }
  function event(login, body) {
    const user = { login, type: 'User' };
    return { action: 'created', sender: user, issue: { number: task.number }, comment: { user, body } };
  }
  const say = (login, body) => handle(api, event(login, body));
  return { api, task, tasks, pulls, messages, writes, labels, join, event, say };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { api, join, say, pulls } = fixture();
  join('alice', '/phm join web codex');
  join('bob', '/phm join web claude');
  console.log('로컬 모의 실습 | GitHub 변경 없음');
  console.log(formatBoard(await briefing(api, 'alice'), 'alice'));
  console.log('alice →', await say('alice', '/phm claim'));
  console.log('bob   →', await say('bob', '/phm claim'));
  console.log('alice →', await say('alice', '/phm release 홈 포커스 회귀 검사 추가 필요'));
  console.log('bob   →', await say('bob', '/phm claim'));
  pulls.push({ number: 3, body: 'Closes #2', user: { login: 'bob' }, requested_reviewers: [{ login: 'alice' }] });
  console.log('bob이 PR #3을 올리고 alice에게 검토 요청 후');
  console.log(formatBoard(await briefing(api, 'alice'), 'alice'));
}
