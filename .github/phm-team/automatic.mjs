import { referencesFor, referenceLimit, checkReferences } from './context.mjs';
import { project, repo } from './config.mjs';
import { briefing, laneOf, list } from './team.mjs';
import { classify } from './policy.mjs';

export const interval = 120_000;
export const dailyLimit = 3;
const maxBytes = 120_000;
const bytes = text => Buffer.byteLength(text, 'utf8');
const normalize = s => s.toLowerCase();

// Explicit allowlist per issue. Never turn a description, comment or path into a command.
export function scope(issue, rules = project, directive = '/phm-auto') {
  if (!laneOf(issue) || issue.user?.type !== 'User' ||
      normalize(issue.user.login) !== normalize(rules.repository.split('/')[0])) return;
  const body = issue.body || '';
  const lines = body.split(/\r?\n/).filter(line => /^\/phm-(auto|check)/.test(line.trimStart()));
  if (bytes(body) > 12000 || lines.length !== 1 || !lines[0].startsWith(directive + ' ')) return;
  const paths = lines[0].slice(directive.length + 1).trim().split(/ +/);
  if (paths.length > 6 || new Set(paths).size !== paths.length) return;
  for (const path of paths) {
    if (path.length > 220 || !/^(?:[\p{L}\d_-][\p{L}\d_.-]*\/)*[\p{L}\d_-][\p{L}\d_.-]*\.(?:md|txt|js|mjs|cjs|ts|tsx|jsx|py|cs|html|css)$/u.test(path) ||
        /(^|\/)(AGENTS|CLAUDE|GEMINI)\.md$|(^|\/)(?:secrets?|credentials?|tokens?|passwords?)(?:\.|\/)|\.min\.js$/i.test(path) ||
        rules.appendOnly.some(root => path.startsWith(root)) ||
        classify(path, 'A', rules, new Set()) !== 'allow') return;
  }
  return paths;
}

function selected(issue, member, teamMode, login) {
  const lane = laneOf(issue);
  if (!teamMode) return ['any', member.lane].includes(lane) && scope(issue);
  if (lane !== member.lane || issue.assignees.length !== 1 || normalize(issue.assignees[0].login) !== login) return;
  if (lane === 'web') return scope(issue);
  if (['model', 'docs'].includes(lane)) return scope(issue, project, '/phm-check');
}

export function choose(board, login, memory, day, teamMode = false) {
  const member = board.members.get(normalize(login));
  if (board.paused || !member || (teamMode && board.roles.get(login) !== member.lane) ||
      memory.attempts.filter(a => a.day === day).length >= dailyLimit) return;
  const possible = (teamMode ? board.mine : [...board.mine, ...board.open]).filter(issue =>
    selected(issue, member, teamMode, login) && !memory.attempts.some(a => a.number === issue.number) &&
    !memory.completed?.includes(issue.number));
  return possible.find(i => i.assignees.length) ?? possible.find(i => laneOf(i) === member.lane) ?? possible[0];
}

const marker = '<!-- phm-static-check-v1 -->';
export function checkComment(raw, base) {
  const result = JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*/i, '').replace(/\s*\x60{3}$/, ''));
  const parts = [result.finding, result.evidence, result.limitations];
  if (Object.keys(result).length !== 3 || parts.some(value => typeof value !== 'string' ||
      !value.trim() || bytes(value) > 1800 || /[@\x60<>\x00-\x1f\u2028\u2029\u202a-\u202e\u2066-\u2069]|:\/\/|github_pat_|gh[pousr]_|sk-[a-z0-9]{15}/i.test(value))) {
    throw new Error('검토 형식 또는 공개 범위 확인 필요');
  }
  return [marker, '### AI 정적 검토 · ' + base,
    '지정한 파일을 읽은 결과입니다. 코드 실행, 브라우저 확인과 테스트는 수행하지 않았습니다.',
    '~~~text', '결과  ' + parts[0], '근거  ' + parts[1], '한계  ' + parts[2], '~~~'].join('\n');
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
export async function tick({ api, login, member, memory, save, generate, wait, trusted, now = Date.now, preview = false, teamMode = false }) {
  const state = await briefing(api, login);
  const current = state.members.get(login);
  if (!current || current.lane !== member.lane || current.agent !== member.agent ||
      (teamMode && state.roles.get(login) !== member.lane)) return 'stop';
  if (state.paused) return 'paused';
  const day = new Date(now()).toISOString().slice(0, 10);
  const check = teamMode && member.lane !== 'web';
  const reported = async n => (await list(api, 'issues/' + n + '/comments')).some(c =>
    normalize(c.user.login) === login && c.body.startsWith(marker));
  let issue;
  const skipped = [];
  // An older untrusted edit must not starve later eligible assignments.
  for (;;) {
    issue = choose(state, login, memory, day, teamMode);
    if (!issue) break;
    if (check && await reported(issue.number)) {
      (memory.completed ??= []).push(issue.number);
      if (!preview) save();
    } else if (teamMode && !preview && !(await trusted(issue))) {
      skipped.push('#' + issue.number);
      state.mine = state.mine.filter(i => i.number !== issue.number);
    } else break;
  }
  if (!issue) {
    if (skipped.length) return 'unverified ' + skipped.join(' ');
    if (teamMode && memory.attempts.filter(a => a.day === day).length >= dailyLimit) return 'daily limit';
    const manual = teamMode && state.mine.filter(i => !selected(i, member, true, login)).map(i => '#' + i.number);
    return manual?.length ? 'manual ' + manual.join(' ') : 'idle';
  }
  const n = issue.number;
  if (preview) return 'preview #' + n;
  if (!teamMode && !(await trusted(issue))) return 'unverified #' + n;
  const branch = 'feat/auto-' + n;
  const same = other => other && other.body === issue.body && other.title === issue.title &&
    laneOf(other) === laneOf(issue) && selected(other, member, teamMode, login);
  const stillMine = async () => {
    const live = await briefing(api, login);
    const who = live.members.get(login);
    if (live.paused || (teamMode && live.roles.get(login) !== member.lane) ||
        who?.agent !== member.agent || who?.lane !== member.lane ||
        !same(live.mine.find(i => i.number === n))) return false;
    return trusted(issue);
  };
  if (!teamMode && !issue.assignees.length) {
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
  if (!check && (await api('git/matching-refs/heads/' + branch)).some(ref => ref.ref === 'refs/heads/' + branch)) {
    (memory.completed ??= []).push(n);
    save();
    return 'existing branch #' + n;
  }
  // Record before input validation and generation. A crash never silently spends the budget twice.
  memory.attempts.push({ number: n, day });
  save();
  const { files, references, tree } = await inputs(api, base, selected(issue, member, teamMode, login));
  if (check && [...files.values()].includes(null)) throw new Error('검토 파일 누락');
  if (!(await stillMine()) || (check && await reported(n))) return 'changed #' + n;
  const raw = await generate({ check, number: n, title: issue.title, body: issue.body, references, files: Object.fromEntries(files) });
  const edits = check ? null : applyEdits(raw, files);
  const body = check ? checkComment(raw, base) : null;
  if (!(await stillMine()) || (await api(baseRef)).object.sha !== base) return 'changed #' + n;
  if (check) {
    if (await reported(n)) return 'changed #' + n;
    const comment = await api('issues/' + n + '/comments', 'POST', { body });
    return 'report https://github.com/' + repo + '/issues/' + n + '#issuecomment-' + comment.id;
  }
  const next = await api('git/trees', 'POST', { base_tree: tree, tree: edits });
  const commit = await api('git/commits', 'POST', {
    tree: next.sha, parents: [base], message: 'feat: 작업 #' + n + ' 초안',
  });
  if (teamMode && !(await stillMine())) return 'changed #' + n;
  // Creating a ref fails if it exists. Never update, delete, or force-push an existing ref.
  await api('git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: commit.sha });
  const pr = await api('pulls', 'POST', {
    head: branch, base: info.default_branch, draft: true, title: '작업 #' + n + ' 초안',
    body: 'Closes #' + n + '\n\n자동 생성 초안입니다. 로컬 테스트는 실행하지 않았습니다. ' +
      'GitHub 검사와 사람의 코드 검토가 필요합니다.\n\n변경 파일\n' + edits.map(e => '- ' + e.path).join('\n'),
  });
  return 'draft https://github.com/' + repo + '/pull/' + pr.number;
}
