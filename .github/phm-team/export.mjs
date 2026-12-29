import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repo, validate } from './config.mjs';

// An allowlist, not a copy of the worktree. No git, network, credentials or local state.
const root = new URL('../../', import.meta.url);
const sources = [
  'AGENTS.md', 'CLAUDE.md', '.agents/rules/phm-team.md', 'docs/AUTO_WORK.md', 'docs/REUSE.md', 'docs/START_PROMPTS.md',
  '.github/workflows/phm-team.yml', '.github/workflows/team-check.yml', '.github/ISSUE_TEMPLATE/phm-work.md',
  ...['agent', 'automatic', 'automatic.test', 'context', 'context.test', 'watch', 'watch.test', 'config', 'demo', 'doctor', 'export', 'policy', 'run', 'team', 'team.test', 'safeguards.test']
    .map(name => '.github/phm-team/' + name + '.mjs'),
];
const templates = {
  product: '대상 사용자, 핵심 흐름, 성공 기준, 범위에서 제외할 일과 근거를 적는다.',
  tech: '런타임 버전, 잠금 파일, 서비스 실행 방법과 의존성 변경 기준을 확인한다.',
  structure: '실행 진입점, 모듈 의존성, 소스와 생성 파일, 배포 경계를 기록한다.',
  roles: '팀장이 분류를 지정한 뒤 본인이 등록한다. 기본 분류는 web, model, docs, any이다. 개인을 자동 등록하지 않는다.',
  constraints: '직접 변경, 합의 후 변경, 보호할 대상을 나눈다. project.json의 경로와 일치시킨다. 인증 정보는 게시하지 않는다.',
  conventions: '선행 조건과 완료 기준을 확인하고 이슈 하나에 브랜치와 PR 하나를 연결한다. 프로젝트의 브랜치와 커밋 규칙을 확인한다.',
  quality: '영역별 테스트, 빌드, 수동 검증과 복구 절차를 적는다. 미실행 검사는 보고한다.',
};
export function exportKit(repository, destination) {
  const config = validate({ repository, protected: [], appendOnly: [], references: {},
    review: ['AGENTS.md', 'CLAUDE.md', '.agents/', '.kiro/', '.github/', 'docs/contracts/', 'docs/decisions/', 'docs/project/', 'docs/reports/'] });
  const files = new Map(sources.map(path => [path, readFileSync(new URL(path, root), 'utf8')
    .replaceAll(repo, repository).replace(/^name: .+ 팀 작업$/m, 'name: 팀 작업')]));
  files.set('.github/phm-team/project.json', JSON.stringify(config, null, 2) + '\n');
  for (const [key, body] of Object.entries(templates)) {
    files.set('.kiro/steering/' + key + '.md', '# ' + key + '\n\n' + body + '\n');
  }
  files.set('docs/project/README.md', '# 제품 기준\n\n대상 사용자, 작업 흐름, 완료 검사, 현재 범위와 검토 중인 제안을 기록한다.\n');
  files.set('docs/reports/README.md', '# 자료 목록\n\n출처, 대상, 조건, 근거와 해석의 제한을 요약한다. 자동 작업에는 검토한 요약만 연결한다.\n');
  files.set('docs/contracts/README.md', '# 인터페이스 계약\n\n제공자, 소비자, 버전, 입출력 예시, 오류, 호환성과 확인 명령을 기록한다.\n');
  files.set('docs/decisions/README.md', '# 결정 기록\n\n번호, 상태, 근거, 대안, 결정, 영향, 검사와 복구 방법을 기록한다.\n');
  files.set('docs/phm-team.md', [
    '# 팀 작업', '', '[초기 설정과 규칙 작성](REUSE.md) · [팀원 프롬프트](START_PROMPTS.md)', '',
    'Issues와 Actions를 활성화한다. 기본 브랜치의 PHM team에서 라벨과 게시판을 초기화한다.',
    '팀장은 쓰기 권한으로 계정을 초대한다. 각자 초대를 수락하고 0번으로 연결한다. 역할을 정한 후 1번으로 등록한다.',
    '이슈에 lane:web, lane:model, lane:docs, lane:any 중 하나를 붙인다. 선행 작업이 끝날 때까지 라벨을 보류한다.',
    '수동 작업은 2번, 개인 소유 저장소에서 배정표를 사용하면 공통 프롬프트 4번, 미배정 초안 모드는 3번을 사용한다. 본인이 단독 담당자인지 확인하고 PR에 Closes #번호를 쓴다. 다른 계정이 검토한다.',
    '참여 이슈에는 /phm join 역할 도구 또는 /phm away, 작업 이슈에는 /phm claim, /phm block 사유, /phm resume, /phm release 인계내용을 쓴다.',
    'node .github/phm-team/demo.mjs 로 두 사람의 배정·인계·검토를 오프라인에서 실습한다.', '',
  ].join('\n'));
  mkdirSync(destination); // Reject any pre-existing output (including a symlink).
  for (const [path, content] of files) {
    const target = resolve(destination, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content, { flag: 'wx' });
  }
  return [...files.keys()];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [repository, destination] = process.argv.slice(2);
  if (!repository || !destination) throw new Error('Use export.mjs OWNER/REPO NEW_DIRECTORY');
  console.log(exportKit(repository, destination).length + ' files | ' + repository + ' | docs/REUSE.md');
}
