# 다른 프로젝트에 적용하기

아래 명령은 새 폴더에 협업 도구와 지침 양식만 만든다. GitHub API 호출, 초대, 원격 설정 변경은 없다. 소스 저장소의 코드, 실험 결과, 팀원, 기존 결정과 프로젝트별 경로를 복사하지 않는다.

```sh
node .github/phm-team/export.mjs OWNER/REPO ../team-kit
```

1. `OWNER/REPO`를 새 GitHub 주소의 소유자와 저장소 이름으로 바꾼다. 출력 폴더는 새 이름을 쓴다. 같은 이름의 폴더가 이미 있으면 중단한다.
2. 새 프로젝트 브랜치에서 생성한 파일을 비교한 뒤 반영한다. 숨김 폴더 `.github`, `.agents`, `.kiro`를 포함한다. 기존 AGENTS.md, 워크플로와 문서는 내용을 병합한다. 원래 파일을 통째로 덮어쓰지 않는다.
3. 아래 프롬프트로 프로젝트 전용 내용을 채운다. `project.json`의 `repository`와 `phm-team.yml`의 저장소 조건이 일치해야 한다. `protected`는 변경 금지, `appendOnly`는 새 하위 폴더만 검토 후 추가, `review`는 검토 경고다. 경로는 루트 상대 파일명 또는 `/`로 끝나는 디렉터리다. 글로브는 사용하지 않는다.
4. GitHub.com 원격을 origin으로 둔 새 저장소 루트에서 아래 검사를 실행한다. 새 서비스의 테스트 워크플로는 따로 유지한다. 기본 제공 역할 분류는 web, model, docs, any다. 분류 자체를 바꾸면 team.mjs, agent.mjs, 실습과 테스트, 라벨·프롬프트를 함께 맞춘다. 개인 배정은 복제하지 않는다.
5. Issues와 Actions를 켜고 PR로 변경을 검토한다. 기본 브랜치에 반영한 뒤 PHM team 실행과 팀 이슈 한 개, 라벨 여섯 개를 확인한다. 필요하면 기본 브랜치에서 Run workflow를 실행한다. 새 저장소 권한과 초대, 승인 필수 여부는 별도로 설정한다.
6. `docs/START_PROMPTS.md`의 0번으로 두 사람이 연결하고 역할이 정해지면 1번을 쓴다. 개인 소유 저장소에서 배정표를 사용하면 [연속 작업](AUTO_WORK.md) 4번을 쓴다. 배정표가 없다면 3번의 미배정 초안 모드를 선택할 수 있다. 작은 작업 하나로 단독 배정, 별도 브랜치 푸시, PR 검토 요청, 다른 계정의 재현을 확인한다.

```sh
node .github/phm-team/doctor.mjs --offline
node --test .github/phm-team/*.test.mjs
node .github/phm-team/demo.mjs
node .github/phm-team/policy.mjs --staged
```

## 프로젝트 전용 지침을 만드는 프롬프트

```text
현재 저장소의 추적 파일을 분류하고 실행·테스트·빌드 진입점과 외부 인터페이스를 실제 코드에서 확인해. 소스, 생성 파일, 데이터와 확정 결과를 구분해. .kiro/steering 양식 일곱 개와 docs/contracts, docs/decisions에 근거 파일과 검사 명령을 채워 줘. 보호할 경로와 합의할 경로를 구분해 .github/phm-team/project.json에 반영해. 보호 실패 사례와 정상 변경을 테스트하고 불확실한 내용은 미확인으로 남겨. 팀원 역할은 지정하지 말고 외부에 게시하지 마.
```

PR 검사는 기본 브랜치의 경로 규칙을 기준으로 동작한다. 최초 설치 시에만 새 규칙을 쓴다. `review` 경고에 승인 강제 기능은 없다. 병합 차단이 필요하면 저장소 규칙에서 해당 검사와 사람의 승인을 필수로 설정한다.

## 새 프로젝트의 참고 자료 연결

내보내기는 `docs/project/README.md`와 `docs/reports/README.md`에 빈 양식을 만든다. 이전 프로젝트의 수치와 참고 경로를 넘기지 않는다. 팀이 검토한 요약이 생기면 `project.json`에 다음과 같이 연결한다.

```json
{
  "references": {
    "docs/project/README.md": ["src/", "README.md"],
    "docs/reports/README.md": ["tests/"]
  }
}
```

기존 JSON에서 `references` 항목만 교체한다. 키는 docs 아래 project, reports, contracts, decisions 폴더의 검토 대상 Markdown 파일이다. 값은 바꿀 파일 경로 또는 /로 끝나는 폴더다. 이 자료는 작업에 따라 AI에 전달되므로 공개할 수 있는 요약만 사용한다. `node .github/phm-team/doctor.mjs --references src/app.js`로 실제 연결을 확인한다.

## 팀 연속 작업을 사용하려면

소유자가 열린 `phm:team` 이슈에 아래 형식의 표를 새 댓글로 쓴다. 계정은 백틱으로 감싸고 역할은 web, model, docs 중 하나를 그대로 쓴다. 각 계정은 한 줄만 쓴다. web은 구현과 초안 PR, model과 docs는 정적 검토 댓글만 게시한다.

```text
| 계정 | 등록 역할 | 업무 |
| --- | --- | --- |
| `example-developer` | web | 구현 이슈 번호 |
| `example-reviewer` | model | 검산 이슈 번호 |
```

댓글 링크에서 `#issuecomment-` 다음 숫자를 복사한다. 새 저장소의 `.github/phm-team/project.json`에 `"teamRoster": 123456`처럼 실제 숫자를 추가하고 검사한 뒤 반영한다. 원본 댓글의 수정, 중복 계정, 배정과 등록 불일치 시 해당 작업을 시작하지 않는다. 역할을 바꾸려면 전체 대기를 중지하고 새 표를 올린 다음 ID를 교체하고 각자 최신 버전에서 다시 시작한다. 내보내기에는 이전 배정표 ID, 계정과 로컬 실행 이력이 들어가지 않는다.

[공통 프롬프트](START_PROMPTS.md) 4번 주소가 새 저장소를 가리키는지 확인한다. 먼저 작은 작업을 단독 배정한다. 작업을 마친 뒤 다음 배정 조회, `/phm pause-team`과 `/phm resume-team`, 중지 후 재시작을 확인한다. 자동 검토는 실제 테스트를 대신할 수 없다.
