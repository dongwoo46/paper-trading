# Market data 도메인 — 시세·일봉·매크로 수집 (paper-trading)
<!-- devkit:pointer
path: ^backend/(collector-api/src/main/.+\.kt|quant-(collector|worker)/.+\.py)$
adr: ../../docs/adr/market-data-collector-worker-incidents.md
why: 시세·OHLCV·매크로 수집과 Redis 시세 발행 코드(collector-api, quant-collector, quant-worker)
-->
<!-- devkit:scope repo-only -->
<!-- devkit:form v2 -->

이 파일은 시세·일봉·매크로 수집 코드의 패키지 자리와 외부 응답 정규화 기준을 정한다. 옛 설계 그림대로 새 코드를 두어 자리가 섞이는 것과 수집 응답을 잘못 읽는 것을 막는다. 옛 설계 그림과 기능 목록은 설명 문서 [collector-api PRD](../../docs/reference/prd/collector-api.md)·[quant-worker PRD](../../docs/reference/prd/quant-worker.md)에 있다.

## 조항

<!-- gt:PTM1 -->
- collector-api 새 코드는 `com.papertrading.collector` 아래 `application`·`domain`·`infra`·`presentation` 에 둔다. HTTP 컨트롤러는 `presentation/`, 스케줄러·기동 이벤트·웹소켓 런타임 같은 진입점은 `application/runtime/` 이나 `application/<소스>/runtime/` 에 둔다(2026-11-22 코드 기준: `CatalogSyncRuntime`, `kis/runtime/CollectorRuntime`, `fred`·`kis` 스케줄러).
  Why: 옛 PRD 그림(`infrastructure/`·`interfaces/`)이 지금 코드와 달라, 그림대로 두면 두 자리가 섞인다(914af05, 2026-11-22 합동 리뷰 고침). — enforce: review
<!-- gt:PTM2 -->
- 다중 종목 조회는 MultiIndex 컬럼을 돌려줄 수 있으니, 응답을 정규화할 때 flatten 을 먼저 한다.
  Why: yfinance 다중 종목 응답은 컬럼이 (필드, 종목) 2단이라 flatten 없이 열 이름으로 읽으면 KeyError 가 나거나 다른 종목 값을 읽는다(사고 규칙 3, 사람 결정 2026-11-29). — enforce: review
