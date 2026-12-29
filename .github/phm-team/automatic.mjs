import { referencesFor, referenceLimit, checkReferences } from './context.mjs';
import { project, repo } from './config.mjs';
import { briefing, laneOf } from './team.mjs';
import { classify } from './policy.mjs';

export const interval = 120_000;
export const dailyLimit = 3;
const maxBytes = 120_000;
const bytes = text => Buffer.byteLength(text, 'utf8');
const normalize = s => s.toLowerCase();

// Explicit allowlist per issue. Never turn a description, comment or path into a command.
export function scope(issue, rules = project) {
  if (!laneOf(issue) || issue.user?.type !== 'User' ||
      normalize(issue.user.login) !== normalize(rules.repository.split('/')[0])) return;
  const body = issue.body || '';
  const lines = body.split(/\r?\n/).filter(line => line.startsWith('/phm-auto'));
  if (bytes(body) > 12000 || lines.length !== 1 || !lines[0].startsWith('/phm-auto ')) return;
  const paths = lines[0].slice(10).trim().split(/ +/);
  if (paths.length > 6 || new Set(paths).size !== paths.length) return;
  for (const path of paths) {
    if (path.length > 220 || !/^(?:[\p{L}\d_-][\p{L}\d_.-]*\/)*[\p{L}\d_-][\p{L}\d_.-]*\.(?:md|txt|js|mjs|cjs|ts|tsx|jsx|py|cs|html|css)$/u.test(path) ||
        /(^|\/)(AGENTS|CLAUDE|GEMINI)\.md$|(^|\/)(?:secrets?|credentials?|tokens?|passwords?)(?:\.|\/)|\.min\.js$/i.test(path) ||
        rules.appendOnly.some(root => path.startsWith(root)) ||
        classify(path, 'A', rules, new Set()) !== 'allow') return;
  }
  return paths;
}

const eligible = (issue, member) => ['any', member.lane].includes(laneOf(issue)) && scope(issue);
export function choose(board, login, memory, day) {
  const member = board.members.get(normalize(login));
  if (!member || memory.attempts.filter(a => a.day === day).length >= dailyLimit) return;
  const possible = [...board.mine, ...board.open].filter(issue => eligible(issue, member) &&
    !memory.attempts.some(a => a.number === issue.number));
  return possible.find(i => i.assignees.length) ?? possible.find(i => laneOf(i) === member.lane) ?? possible[0];
}

export function applyEdits(raw, files) {
  const { edits } = JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*/i, '').replace(/\s*\x60{3}$/, ''));
  if (!Array.isArray(edits) || !edits.length || edits.length > 40) throw new Error('빈 결과 또는 편집 수 초과');
  const changed = new Map();
  for (const { path, before, after } of edits) {
    if (!files.has(path) || typeof before !== 'string' || typeof after !== 'string' || after.includes('\0')) {
      throw new Error('허용되지 않은 변경');
    }
    const source = changed.get(path) ?? files.get(path);
    let result;
    if (source === null) {
      if (before !== '') throw new Error('새 파일 기준 불일치');
      result = after;
    } else {
      const index = source.indexOf(before);
      if (!before || index === -1 || index !== source.lastIndexOf(before)) throw new Error('원문 위치가 불명확함');
      result = source.slice(0, index) + after + source.slice(index + before.length);
    }
    if (!result.trim() || bytes(result) > maxBytes) throw new Error('파일 삭제 또는 크기 초과');
    changed.set(path, result);
  }
  const entries = [...changed].filter(([path, content]) => files.get(path) !== content);
  if (!entries.length) throw new Error('실제 변경 없음');
  return entries.map(([path, content]) => ({ path, mode: '100644', type: 'blob', content }));
}

export async function inputs(api, base, paths, rules = project) {
  const docs = referencesFor(paths, rules);
  const commit = await api('git/commits/' + base);
  const result = await api('git/trees/' + commit.tree.sha + '?recursive=1');
  if (result.truncated) throw new Error('불완전한 파일 목록');
  const tree = new Map(result.tree.map(entry => [entry.path, entry]));
  const files = new Map();
  const references = {};
  let size = 0, referenceSize = 0;
  for (const path of [...paths, ...docs]) {
    const reference = docs.includes(path);
    const entry = tree.get(path);
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const parent = tree.get(parts.slice(0, i).join('/'));
      if (parent && parent.type !== 'tree') throw new Error('비정상 경로');
    }
    if (!entry) {
      if (reference) throw new Error('참고 문서 누락 ' + path);
      files.set(path, null);
      continue;
    }
    if (entry.mode !== '100644' || entry.type !== 'blob' || !Number.isInteger(entry.size) ||
        (reference ? (referenceSize += entry.size) > referenceLimit : (size += entry.size) > maxBytes)) throw new Error('입력 유형 또는 크기 초과');
    const blob = await api('git/blobs/' + entry.sha);
    if (blob.encoding !== 'base64') throw new Error('파일 인코딩 오류');
    const data = Buffer.from(blob.content, 'base64');
    if (data.includes(0) || data.length !== entry.size) throw new Error('텍스트 확인 실패');
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data);
    if (reference) references[path] = text;
    else files.set(path, text);
  }
  checkReferences(references);
  return { files, references, tree: commit.tree.sha };
}

// A single poll. Only the local CLI adapter can invoke a model. No remote code is executed here.
export async function tick({ api, login, member, memory, save, generate, wait, trusted, now = Date.now, preview = false }) {
  const state = await briefing(api, login);
  const current = state.members.get(login);
  if (!current || current.lane !== member.lane || current.agent !== member.agent) return 'stop';
  const day = new Date(now()).toISOString().slice(0, 10);
  const issue = choose(state, login, memory, day);
  if (!issue) return 'idle';
  const n = issue.number;
  if (preview) return 'preview #' + n;
  if (!(await trusted(issue))) return 'unverified #' + n;
  const branch = 'feat/auto-' + n;
  const same = other => other && other.body === issue.body && other.title === issue.title &&
    laneOf(other) === laneOf(issue) && eligible(other, member);
  const stillMine = async () => {
    const live = await briefing(api, login);
    const who = live.members.get(login);
    if (who?.agent !== member.agent || who?.lane !== member.lane ||
        !same(live.mine.find(i => i.number === n))) return false;
    return trusted(issue);
  };
  if (!issue.assignees.length) {
    if (memory.claims[n] && now() - memory.claims[n] < 15 * 60_000) return 'waiting #' + n;
    memory.claims[n] = now();
    save();
    await api('issues/' + n + '/comments', 'POST', { body: '/phm claim' });
    await wait(12_000);
  }
  if (!(await stillMine())) return 'waiting #' + n;
  const info = await api('');
  if (!info.permissions?.push || info.archived) return 'stop';
  const baseRef = 'git/ref/heads/' + info.default_branch;
  const base = (await api(baseRef)).object.sha;
  // Record attempts BEFORE calling the model. A crash cannot silently spend the budget twice.
  memory.attempts.push({ number: n, day });
  save();
  if ((await api('git/matching-refs/heads/' + branch)).some(ref => ref.ref === 'refs/heads/' + branch)) {
    return 'existing branch #' + n;
  }
  const { files, references, tree } = await inputs(api, base, scope(issue));
  if (!(await stillMine())) return 'changed #' + n;
  const raw = await generate({ number: n, title: issue.title, body: issue.body, references, files: Object.fromEntries(files) });
  const edits = applyEdits(raw, files);
  if (!(await stillMine()) || (await api(baseRef)).object.sha !== base) return 'changed #' + n;
  const next = await api('git/trees', 'POST', { base_tree: tree, tree: edits });
  const commit = await api('git/commits', 'POST', {
    tree: next.sha, parents: [base], message: 'feat: 작업 #' + n + ' 초안',
  });
  // Creating a ref fails if it exists. Never update, delete, or force-push an existing ref.
  await api('git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: commit.sha });
  const pr = await api('pulls', 'POST', {
    head: branch, base: info.default_branch, draft: true, title: '작업 #' + n + ' 초안',
    body: 'Closes #' + n + '\n\n자동 생성 초안입니다. 로컬 테스트는 실행하지 않았습니다. ' +
      'GitHub 검사와 사람의 코드 검토가 필요합니다.\n\n변경 파일\n' + edits.map(e => '- ' + e.path).join('\n'),
  });
  return 'draft https://github.com/' + repo + '/pull/' + pr.number;
}
