# CMP Lab 팀 하네스 시작하기

팀원마다 자기 컴퓨터에서 Codex, Claude Code, Kiro, Antigravity 중 하나를 연다. **GitHub 이슈는 업무 목록이고, 담당자 칸은 누가 작업 중인지 보여 준다.** 작업 결과는 PR로 넘긴다. 다른 팀원의 에이전트는 자신의 차례에 검토 요청을 읽는다. 누군가의 컴퓨터나 AI 계정에 원격 접속할 필요가 없다.

## 먼저 두 사람의 흐름을 내 컴퓨터에서 보기

저장소 루트에서 Node.js 22 이상으로 다음을 실행한다. GitHub에 글을 쓰거나 모델을 호출하지 않는다.

```sh
node .github/phm-team/demo.mjs
```

| 순서 | Alice의 Codex | Bob의 Claude Code | GitHub에서 확인할 상태 |
| --- | --- | --- | --- |
| 1 | 웹 역할로 참여 | 웹 역할로 참여 | 참여 이슈에 계정별 등록 댓글 |
| 2 | 홈 포커스 작업을 맡음 | 같은 작업을 요청 | 담당자 Alice 한 명 |
| 3 | 다음 검사 방법을 적고 인계 | 인계 메모를 읽고 맡음 | 담당자 Bob 한 명 |
| 4 | 검토 요청을 받음 | 수정 후 PR을 열고 Alice에게 검토 요청 | Alice에게 PR 검토가 먼저 표시됨 |

## 팀장이 처음에 하는 일

1. **공유할 변경을 확인한다.** [저장소](https://github.com/ChungA1010/SolvingProblem)의 새 브랜치로 하네스를 올리고 PR을 연다. PR은 변경을 검토하는 화면이다. 여기까지 해도 기본 브랜치의 작업 배정 기능은 달라지지 않는다.
2. **검토하고 병합한다.** GitHub의 기본 브랜치를 확인한 뒤 하네스 PR을 병합한다. 작성 당시 기본 브랜치는 `feat/cmp-virtual-lab`이다. 기존 [웹 자동화 초안 #17](https://github.com/ChungA1010/SolvingProblem/pull/17)은 별도 기능이다. 이 팀 방식에는 AI용 API 키를 등록할 필요가 없다.
3. **팀 게시판을 확인한다.** 기본 브랜치에 `.github/workflows/phm-team.yml`이 추가되거나 변경되면 자동 검사를 거쳐 [팀 참여 이슈](https://github.com/ChungA1010/SolvingProblem/issues?q=is%3Aissue+is%3Aopen+label%3Aphm%3Ateam) 한 개와 라벨 여섯 개를 준비한다. 복구할 때는 [PHM team](https://github.com/ChungA1010/SolvingProblem/actions/workflows/phm-team.yml)에서 **Run workflow**를 누르고 기본 브랜치를 선택한다. 재실행하면 기존 항목을 재사용한다. 다른 작업 이슈는 바꾸지 않는다.
4. **팀원을 초대한다.** 저장소의 **Settings → Collaborators → Add people**에서 각자의 GitHub 아이디를 확인하고 초대한다. 팀원은 초대를 수락한다. 배정 명령을 사용할 계정에 이 저장소 쓰기 권한이 있어야 한다. 공개 저장소의 이슈와 PR은 외부에서도 읽을 수 있다.
5. **작은 작업 하나를 연다.** [Issues](https://github.com/ChungA1010/SolvingProblem/issues)에서 **New issue → CMP Lab 팀 작업**을 선택한다. 원하는 결과, 수정 범위, 검사 방법을 쓰고 아래 라벨 중 **한 개**만 붙인다. 기존 이슈는 팀장이 범위를 확인하고 라벨을 붙인 경우에만 대기열에 들어간다.
6. **팀원에게 [시작 프롬프트 4번](START_PROMPTS.md)을 한 번 보낸다.** [소유자 배정표](https://github.com/ChungA1010/SolvingProblem/issues/21#issuecomment-8177107236)의 역할과 실제 이슈 담당을 확인한다. [연속 작업과 중지](AUTO_WORK.md)를 따른다. 자동 대기에는 Git, Node.js 22 이상, gh와 본인의 AI CLI 로그인이 필요하다. 아래의 일반 수동 배정 절차는 연속 작업과 동시에 사용하지 않는다.
7. **첫 인수인계를 확인한다.** 한 사람이 작업 이슈 담당자가 되고 PR의 검토 요청에 다른 계정이 표시되는지 확인한다. 검토자는 변경 내역과 검사를 확인한다. 병합 여부는 사람이 결정한다.

### 처음 시험할 이슈 예시

| 항목 | 예시 |
| --- | --- |
| 제목 | 처음 실행하는 사람을 위해 웹 테스트 준비 순서 추가 |
| 라벨 | `lane:docs` |
| 범위 | `ui-redesign/README.md`의 로컬 테스트 설명 |
| 완료 기준 | 기존 문서와 비교해 빠진 단계가 있으면 추가한다. 첫 실행자가 잠금 파일 설치와 테스트 순서를 재현할 수 있어야 한다. 이미 충족하면 근거를 남기고 중복 수정을 피한다. |
| 검토 | 다른 계정에서 안내에 따라 명령을 실행하고 통과 여부와 환경을 적는다. |

## 매번 작업을 고르는 방식

| 라벨 | 배정 대상 | 작업 예 |
| --- | --- | --- |
| `lane:web` | web | 홈, 팩토리, 실험실 UI, 회귀 검사 |
| `lane:model` | model | MRR 예측 평가, 데이터 분할 검증 |
| `lane:docs` | docs | 실험 설명, 사용 안내, 재현 절차 |
| `lane:any` | 모든 등록자 | 공통 확인, 작은 오류 수정 |

- 다른 계정의 검토 요청 → 이미 맡은 작업 → 내 역할의 오래된 미배정 작업 → 공통 작업 순서다. 요청받은 검토를 마치고 나면 다시 조회한다.
- `/phm claim`은 요청이다. GitHub Actions가 작성자의 권한과 역할, 이슈의 최신 담당자와 라벨을 확인한다. 담당자가 본인 한 명으로 표시된 뒤에만 작업한다. 같은 이슈 명령은 직렬로 처리한다. 응답이 늦거나 빠지면 실제 상태를 확인한 후 다시 요청한다.
- PR 본문에 `Closes #23`처럼 이슈 번호를 한 줄로 남긴다. 열려 있는 같은 저장소 PR의 `Closes`, `Fixes`, `Resolves`, `Refs` 참조는 대기열에서 제외한다. 검토 요청은 GitHub **Reviewers**에서 실제 다른 계정에 보낸다. 수정 요청은 작성자가 같은 PR에서 반영하고 다시 검토를 요청한다.
- 역할은 일감을 정하는 기준이다. GitHub의 파일 쓰기 권한을 역할별로 제한하지 않는다. 코드를 누가 승인할지와 병합 요건은 저장소 설정으로 관리한다.
- 상태판의 참여 정보는 마지막 등록 댓글 기준이다. 현재 접속 여부나 AI 사용량을 측정하지 않는다. `/phm away`는 참여 명단에서 빠지게 하며, 기존 담당 작업은 그대로 둔다.

## 명령 모음

로컬 명령은 저장소 루트에서 `node .github/phm-team/agent.mjs` 뒤에 이어서 쓴다. 예시 번호 23은 실제 작업 번호로 바꾼다.

| 할 일 | 로컬 명령 뒷부분 | GitHub에서 직접 할 때 |
| --- | --- | --- |
| 참여 또는 역할 변경 | `join web codex` | 팀 이슈에 `/phm join web codex` |
| 현황만 읽기 | `status` | 팀 이슈, 담당자, 검토 요청 확인 |
| 한 건 고르기 | `next` | 새 일일 때 작업 이슈에 `/phm claim` |
| 대기 후 한 건 고르기 | `next --wait` | 1분 간격으로 최대 5분 확인 |
| 보류 | `block 23 "입력 단위 합의 필요"` | 작업 이슈에 `/phm block 입력 단위 합의 필요` |
| 보류 해제 | `resume 23` | 작업 이슈에 `/phm resume` |
| 담당 인계 | `release 23 "원격 브랜치와 다음 검사"` | 작업 이슈에 `/phm release 원격 브랜치와 다음 검사` |
| 자리 비우기 | `away` | 팀 이슈에 `/phm away` |

보류, 해제와 인계는 현재 단독 담당자만 할 수 있다. 보류 중의 담당자는 유지한다. 담당자가 장기간 자리를 비우면 관리자가 인계 내용을 확인하고 GitHub에서 직접 조정한다. 로컬 파일은 자동으로 전송되지 않는다.

## 코드를 읽는 순서

| 순서 | 파일 | 확인할 동작 |
| --- | --- | --- |
| 1 | [시작 프롬프트](START_PROMPTS.md)와 [공통 규칙](../AGENTS.md) | 어떤 일을 자동으로 맡고 어디에서 멈추는가 |
| 2 | [agent.mjs](../.github/phm-team/agent.mjs) | 현재 GitHub 계정을 확인하고 한 건을 고른 뒤 담당을 다시 읽는다. |
| 3 | [team.mjs](../.github/phm-team/team.mjs) | `roster`가 참여자를 복원하고 `briefing`이 일감을 정렬한다. `handle`은 권한과 배정 상태를 검사한다. |
| 4 | [PHM team](../.github/workflows/phm-team.yml) | 기본 브랜치의 코드가 이슈별로 명령을 처리한다. PR 코드를 이 권한으로 실행하지 않는다. |
| 5 | [실습](../.github/phm-team/demo.mjs)과 [테스트](../.github/phm-team/team.test.mjs) | 실제 계정에 영향을 주지 않고 규칙을 바꿔 본다. |

## 문제가 생기면

- **팀 이슈가 없다** — 기본 브랜치에 병합했는지, 초기화 실행이 성공했는지 확인한다. [GitHub의 issue_comment 실행 조건](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#issue_comment)을 따른다.
- **배정이 되지 않는다** — 초대 수락, 쓰기 권한, 팀 참여 댓글, 역할 라벨 한 개, 기존 담당자와 PR을 차례로 확인한다. [담당자 API](https://docs.github.com/en/rest/issues/assignees#add-assignees-to-an-issue)가 요청한 사용자를 반영했는지 다시 읽는다.
- **공개 현황만 확인하고 싶다** — `node .github/phm-team/run.mjs board 내아이디`를 쓴다. 공개 API 요청 한도에 걸리면 로그인한 GitHub CLI의 `status`를 사용한다.
- **하네스를 수정했다** — `node --test .github/phm-team/*.test.mjs`와 `node .github/phm-team/demo.mjs`를 먼저 실행한다.

## 첫 연결과 규칙 변경

루트에서 `node .github/phm-team/doctor.mjs`로 로그인, 계정의 쓰기 권한 표시, 라벨, 게시판, 역할을 읽는다. `--offline`은 로컬 파일과 원격 주소만 본다. 첫 작업에서 실제 배정과 푸시를 확인한다. [다른 저장소에 적용하는 방법](REUSE.md)에서 경로 정책과 검토 경고의 범위를 확인한다.
