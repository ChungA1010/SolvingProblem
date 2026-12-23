# 개발 환경

- Python은 `pyproject.toml`이 지정한 3.12 계열이다. `cmp-ml`은 실험 CLI, `cmp-api`는 로컬 FastAPI 서버다. 서비스 의존성은 `requirements-service.lock.txt`, 학습 의존성은 `requirements.lock.txt`와 해당 실험 안내를 확인한다. PyTorch와 scikit-learn 모델은 신뢰한 원본과 해시를 확인한다.
- 웹은 `ui-redesign/`의 HTML, CSS, JavaScript로 구성한다. Three.js는 0.187.0, 장면 번들은 esbuild, 공통 스타일은 Tailwind CLI로 관리한다. 잠금 파일을 따라 npm ci를 쓴다.
- Unity 프로젝트는 `unity/CmpDemo`, 편집기는 `6000.3.21f1`이다. C# 직렬화 필드와 Python 응답을 함께 확인한다.
- 팀 도구는 Node.js 22 이상, Git, 개인 GitHub 연결을 사용한다. CLI 명령에는 gh가 필요하다. CI는 Node.js 24를 쓴다. 다른 런타임이나 프레임워크 도입은 합의 후 기록한다.
