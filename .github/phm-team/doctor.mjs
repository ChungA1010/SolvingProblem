import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repo, verifyOrigin } from './config.mjs';
import { briefing, hubLabel, blockedLabel, lanes, list } from './team.mjs';

export const steering = ['product', 'tech', 'structure', 'roles', 'constraints', 'conventions', 'quality'];
export function checkFiles() {
  const files = ['AGENTS.md', 'CLAUDE.md', '.agents/rules/phm-team.md', 'docs/START_PROMPTS.md', 'docs/AUTO_WORK.md',
    'docs/decisions/README.md', 'docs/contracts/README.md', 'docs/phm-team.md',
    ...steering.map(key => '.kiro/steering/' + key + '.md')];
  for (const path of files) {
    if (!readFileSync(path, 'utf8').trim()) throw new Error('빈 문서 ' + path);
  }
  if (!readFileSync('.github/workflows/phm-team.yml', 'utf8').includes("github.repository == '" + repo + "'")) {
    throw new Error('워크플로와 project.json의 저장소가 다릅니다.');
  }
}

export async function inspect(api, login) {
  const info = await api('');
  if (!info.permissions?.push || info.archived || !info.has_issues) {
    throw new Error('초대 수락, 저장소 쓰기 권한, Issues 활성화 상태를 확인하세요.');
  }
  const names = new Set((await list(api, 'labels')).map(l => l.name));
  const missing = [hubLabel, blockedLabel, ...lanes.map(l => 'lane:' + l)].filter(n => !names.has(n));
  if (missing.length) throw new Error('라벨 누락 ' + missing.join(', '));
  const board = await briefing(api, login);
  if (!board.hub) throw new Error('팀 게시판이 없습니다. PHM team을 초기화하세요.');
  const member = board.members.get(login.toLowerCase());
  return [repo, info.default_branch, login, '팀 #' + board.hub.number,
    member ? member.lane + '/' + member.agent : '미등록 · 역할 지정 대기'].join(' | ');
}

function run(command, ...args) {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000, maxBuffer: 16 * 1024 * 1024 }).trim();
  } catch {
    throw new Error(command === 'gh' ? 'gh 설치와 로그인 또는 GitHub 연결을 확인하세요. docs/START_PROMPTS.md 참고'
      : '저장소 루트에서 Git 설치와 origin을 확인하세요.');
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js 22 이상이 필요합니다.');
    checkFiles();
    verifyOrigin(run('git', 'remote', 'get-url', 'origin'));
    console.log('로컬 확인 완료 | ' + repo + ' | ' + run('git', '--version') + ' | Node ' + process.version);
    if (process.argv[2] !== '--offline') {
      const login = run('gh', 'api', 'user', '--jq', '.login');
      console.log(await inspect(path => JSON.parse(run('gh', 'api', 'repos/' + repo + (path ? '/' + path : ''))), login));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
