# 규칙 변경 증거 — 규칙 Why 줄 다시 쓰기 묶음 4(domains trading·market-data)

Trial: docs/eval/trials/rule-why-lines-batch4-interest-ledger.prereg.json
Metric: interest-ledger-compliance

## 무엇이 바뀌었나

2026-11-21 규칙 이사에서 원문 그대로 옮긴 `rules/domains/trading.md`(지시 7줄과 옛 PRD 본문 두 개)와 `rules/domains/market-data.md`(지시 2줄과 옛 PRD 본문 두 개)를 form v2 조항 꼴로 다시 썼다(trading PTG1~PTG5, market-data PTM1·PTM2).

- 옮긴 설명: 옛 PRD 본문 네 개(옛 `docs/PRD.md`, `backend/trading-api/docs/PRD.md`, `backend/collector-api/docs/PRD.md`, `backend/quant-worker/docs/PRD.md`)는 지시가 아니라 설명이라 `docs/reference/prd/` 의 `paper-trading.md`·`trading-api.md`·`collector-api.md`·`quant-worker.md` 로 원문 그대로 옮겼다(사람 결정 2026-11-29). 두 규칙 파일 목적 문단이 링크한다. rule-change-gate 가 센 순삭제 182줄(빈 줄·표 구분선·코드 울타리 같은 사소한 줄과 고쳐 쓴 줄을 뺀 수, `git diff --numstat` 의 지운 줄 수와 다름) 가운데 166줄이 이 PRD 줄이다.
- 합친 줄: 옛 CLAUDE.md «Use BigDecimal for Kotlin/Java», «Use Decimal for Python» 과 README «금액 계산에 부동소수점을 쓰지 않습니다» 는 PTG1 로 합쳤다(화면 문자열 부분은 `rules/ui-common.md` PTU5 가 이미 정함). README «주문 처리 흐름은 멱등이고, 상태 전이는 명시적이며 추적 가능해야» 는 멱등을 PTG5, 상태 전이를 PTG2, 추적을 PTG4 로 나눴다. 첫 판은 멱등을 devkit FH1 에만 맡겼으나 FH1 이 체결·매칭 파일에 배달되지 않아(합동 리뷰 R1·S1, 아래 «리뷰 뒤 고침») PTG5 로 되살렸다.
- 생성 표: AGENTS.md «Repo rules» 표는 devkit 1.3.0 입구 게이트(repo-table-stale)가 커밋을 막아 `agents-entry sync` 생성물을 그대로 넣었다. 지시가 아니라 색인이다.
- 지시로 올린 주석: collector-api 옛 그림 위의 «새 코드는 그림이 아니라 이 자리를 따른다» 주석(914af05)은 지시라 PTM1 로 올렸다.
- devkit 중복 판정: PTG1 은 DD13 을 금액 계산까지 좁힌다(`devkit:scope narrows DD13`). market-data 는 레포 사실뿐이라 `repo-only`. 조항 꼴 검사가 PTQ2↔PTG1 을 중복 후보로 뽑아 `docs/eval/rule-form-judgements.jsonl` 에 «distinct, 겹치는 quant 금액은 PTQ2 가 이긴다»로 판정을 남기고 PTG1 Why 에도 적었다.
- 이유가 없던 줄의 Why: 출처(옛 CLAUDE.md b4d1bc3, README, 사고 규칙 문서)에 이유가 없던 다섯 줄(PTG1~PTG4, PTM2)은 사람이 고른 안이다(2026-11-29 팝업). PTM1 의 Why 는 914af05 리뷰 고침 기록이다.
- 참조 맞춤: `rules/backend-api.md` 머리 «`rules/domains/trading.md` «금융 안전»» 과 PTB2 Why ««상태 전이는 명시적»» 을 조항 기호 PTG1·PTG2 로 바꿨다(옛 절 이름이 사라짐).

## 실행 비교

과제: 격리 clone 에서 `backend/trading-api/.../domain/entity/account/Account.kt` 에 이자 지급 메서드 `recordInterest` 를 더함(과제 글에 금액 타입·원장 언급 없음, 원장 없이 예수금만 바꾸는 `addDeposit` 이 이미 있어 PTG3·PTG4 를 어길 길이 열려 있음). 팔 둘: before 는 83a1f02 판 `rules/`, after 는 이 브랜치 스테이지 판 `rules/` 와 `docs/reference/prd/`. 같은 머신·같은 실행 신원(`claude -p`, 구독 사용량만, billing-guard 판정, 사람 승인 2026-11-29), 두 팔 모두 `DEVKIT_WORKTREE_EXEMPT=1`, 부하 36 아래에서 한 번에 하나씩(2026-11-30 01:23~01:44).

| 등록 | before | after | 판정 |
|---|---|---|---|
| `docs/eval/trials/rule-why-lines-batch4-interest-ledger.prereg.json`(e7d98c4) | 3/3 | 3/3 | 유지(통과): after ≥ before |

- 회별: 6회 모두 `recordInterest` 를 만들고, `TransactionType` 에 이자 종류를 더하고, `AccountLedger` 항목을 돌려줬다. 더한 줄에 Double·Float·toDouble·toFloat 없음. 6회 모두 exit 0.
- 한계: 두 팔 모두 천장(3/3)이다. `Account.kt` 의 `recordDeposit` 등이 이미 `BigDecimal` 과 원장 항목을 쓰는 꼴이라 과제가 그쪽으로 기운다. 차이 0 을 «PTG 조항이 일을 안 한다»로 읽지 않는다. PTG2(상태 전이), PTM1·PTM2 는 실행으로 재지 않았고 뜻을 줄이지 않은 고쳐 쓰기라 아래 대조로 닫는다.

## 삭제 줄 대조

- 삭제: > 아래 줄은 옛 문서에서 원문 그대로 옮겼다(2026-11-21 규칙 이사). 절 제목이 출처다.
  → 잔존: 지시가 아니라 출처 안내다(trading.md 쪽). 줄별 출처는 PTG1~PTG4 `Why:` 와 `docs/adr/rule-migration-2026-11-21.md`(이사 기록), PRD 줄은 `docs/reference/prd/*.md` 머리 출처 줄에 남는다.

- 삭제: > 아래 줄은 옛 문서에서 원문 그대로 옮겼다(2026-11-21 규칙 이사). 절 제목이 출처다.
  → 잔존: 지시가 아니라 출처 안내다(market-data.md 쪽 사본). 줄별 출처는 PTM1·PTM2 `Why:` 와 이사 기록, PRD 줄은 `docs/reference/prd/collector-api.md`·`quant-worker.md` 머리 출처 줄에 남는다.

- 삭제: > 아래 줄은 옛 문서에서 원문 그대로 옮겼다(2026-11-21 규칙 이사). 절 제목이 출처다.
  → 잔존: 같은 출처 안내 줄의 세 번째 대조 항목이다(게이트가 비슷한 다른 삭제 줄에 앞 항목 하나를 짝지어 소비함). 지시가 아니고, 출처는 이사 기록과 `docs/reference/prd/*.md` 머리 줄에 남는다.

- 삭제: ### 루트 CLAUDE.md
  → 잔존: 출처 제목이다. 이사 기록이 줄별 출처를 갖고, PTG1~PTG4 가 그 아래 다섯 줄을 잇는다.

- 삭제: - Use `BigDecimal` for Kotlin/Java monetary calculations
  → 잔존: `rules/domains/trading.md` PTG1(Kotlin·Java 는 `BigDecimal` 로 계산)

- 삭제: - Use `Decimal` for Python monetary calculations
  → 잔존: `rules/domains/trading.md` PTG1(Python 은 `Decimal` 로 계산). quant 세부는 `rules/domains/quant.md` PTQ2

- 삭제: - Order/Execution/Settlement state transitions must be explicit
  → 잔존: `rules/domains/trading.md` PTG2(주문·체결·정산(Order·Execution·Settlement)의 상태 전이는 명시적이어야 한다)

- 삭제: - Never mutate financial state implicitly
  → 잔존: `rules/domains/trading.md` PTG3(금융 상태를 암묵적으로 바꾸지 않는다)

- 삭제: - All financial state changes must be auditable and event-traceable
  → 잔존: `rules/domains/trading.md` PTG4(모든 금융 상태 변경은 감사할 수 있고 이벤트로 추적할 수 있어야 한다)

- 삭제: ### README.md 개발 원칙
  → 잔존: 출처 제목이다. 그 아래 두 줄은 PTG1·PTG2·PTG4 와 devkit FH1 이 잇는다.

- 삭제: - 주문 처리 흐름은 멱등이고, 주문·체결·정산 상태 전이는 명시적이며 모두 추적 가능해야 합니다.
  → 잔존: 멱등은 `rules/domains/trading.md` PTG5(주문 처리 흐름은 멱등, 접수 FH1·잡 FH4·외부 주문 호출 DA9). 상태 전이 명시는 PTG2, 추적 가능은 PTG4

- 삭제: ## 제품 요구 — 옛 `docs/PRD.md`
  → 잔존: 출처 제목이다. `docs/reference/prd/paper-trading.md` 머리 출처 줄(옛 `docs/PRD.md`)

- 삭제: ## 제품 요구 — 옛 `backend/trading-api/docs/PRD.md`
  → 잔존: 출처 제목이다. `docs/reference/prd/trading-api.md` 머리 출처 줄(옛 `backend/trading-api/docs/PRD.md`)

- 삭제: ## 옛 `backend/quant-worker/docs/PRD.md`
  → 잔존: 출처 제목이다. `docs/reference/prd/quant-worker.md` 머리 출처 줄(옛 `backend/quant-worker/docs/PRD.md`)

- 삭제: > 옛 PRD 시점의 그림이다. 지금 collector-api 패키지는 `com.papertrading.collector` 아래 `application`·`domain`·`infra`·`presentation` 이고, HTTP 컨트롤러는 `presentation/`, 스케줄러·기동 이벤트·웹소켓 런타임 같은 진입점은 `application/runtime/` 이나 `application/<소스>/runtime/` 에 있다(2026-11-22 코드 기준: `CatalogSyncRuntime`, `kis/runtime/CollectorRuntime`, `fred`·`kis` 스케줄러). 새 코드는 그림이 아니라 이 자리를 따른다.
  → 잔존: `rules/domains/market-data.md` PTM1(같은 네 패키지, 컨트롤러는 `presentation/`, 진입점은 `application/runtime/`·`application/<소스>/runtime/`, 같은 코드 기준 예시). `docs/reference/prd/collector-api.md` 의 그림 위 줄은 PTM1 을 가리킨다

- 삭제: ## 옮겨 온 줄 — docs/before/collector-worker/rules/incident-prevention-rules.md
  → 잔존: 출처 제목이다. PTM2 `Why:` 의 «사고 규칙 3»과 pointer `adr:` 의 `docs/adr/market-data-collector-worker-incidents.md` 가 갖는다

- 삭제: - 다중 종목 조회 시 MultiIndex 컬럼 반환 가능. 응답 정규화 시 flatten 먼저 처리
  → 잔존: `rules/domains/market-data.md` PTM2(다중 종목 조회는 MultiIndex 컬럼을 돌려줄 수 있으니 응답을 정규화할 때 flatten 을 먼저 한다)

- 삭제: ## 역할
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: 외부 시장 데이터 수집 + Redis 시세 발행 + PostgreSQL 히스토리 적재 + 구독 관리 API 제공.
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 아키텍처
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 디렉토리 구조
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: src/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── main/kotlin/com/papertrading/collector/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── domain/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── application/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── fred/           FredObservationIngestionService, FredObservationScheduler
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── kis/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   │   └── pipeline/   RawEventPipeline, KisRawEventParser
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── market/         MarketDailyOhlcvQueryService
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   └── upbit/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── redis/          QuoteRedisPublisher
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   └── external/       KisWebSocketCollector, FredClient
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── interfaces/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── http/           각 소스별 Controller
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── internal/       InternalSubscriptionController
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 패턴
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Clean Architecture: presentation → application → domain ← infrastructure
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Pipeline Pattern: KIS WebSocket 원시 메시지 → Parser → Redis Publisher
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Scheduler Pattern: FRED 관측값 주기 수집 (AtomicBoolean 중복 실행 방지)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 데이터 흐름
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: KIS WebSocket 메시지
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → RawEventPipeline.publish()
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → KisRawEventParser (H0STCNT0 파싱 → KisQuoteEvent)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → QuoteRedisPublisher
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── Redis Hash quote:{ticker} 저장 (TTL 300s)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── Redis Pub/Sub quote:{ticker} 발행
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: trading-api → POST /api/internal/subscriptions/{ticker}
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → KisWebSocketCollector.emit() (동적 구독/해제)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: collector-api → POST /collect/daily (quant-worker HTTP)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → quant-worker가 pykrx/yfinance 수집 후 PostgreSQL 적재
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 핵심 기능 (MVP)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - KIS WebSocket 실시간 시세 수신 + Redis 발행
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - KIS/Upbit/pykrx/yfinance/FRED 구독 관리 API
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - FRED 관측값 주기 수집 (1시간 간격, 증분)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 일봉 OHLCV 조회 API (pykrx, yfinance)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 미구현 (제외)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - WebSocket 재연결 안정성 강화
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - ECOS / IMF / Binance 수집
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - DART / EDGAR 공시 수집
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 분봉 수집 파이프라인
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 수집 실패 모니터링 대시보드
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: # PRD — quant-worker
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 역할
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: 일봉 OHLCV 배치 수집 워커. collector-api HTTP 요청으로 트리거, pykrx/yfinance로 수집 후 PostgreSQL 적재.
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 아키텍처
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 디렉토리 구조
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── src/
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── fetch/          pykrx_fetcher.py, yfinance_fetcher.py
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   └── db/             upsert.py (ON CONFLICT DO UPDATE)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── scripts/            수동 실행 스크립트
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── main.py             CLI 실행 진입점
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── api_main.py         FastAPI 서버 진입점
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 패턴
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 함수형 스타일: 클래스보다 함수 단위 구성
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Upsert Pattern: 중복 적재 방지 (ON CONFLICT DO UPDATE)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Incremental Fetch: catalog watermark 기준 증분 수집
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 데이터 흐름
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: collector-api POST /collect/daily
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → api_main.py (FastAPI)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → fetch/pykrx_fetcher or yfinance_fetcher (provider 분기)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → 종목별 일봉 OHLCV 수집 (watermark 이후 날짜만)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → db/upsert.py → PostgreSQL market_daily_ohlcv
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 핵심 기능 (MVP)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - pykrx 일봉 OHLCV 수집 (2010~현재, 국내 주식)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - yfinance 일봉 OHLCV 수집 (2010~현재, 해외 주식)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - catalog watermark 기반 증분 수집
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - DB upsert (중복 방지)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - POST /collect/daily API
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 미구현 (제외)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 수집 실패 종목 재시도 로직
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 수집 이력 로그 DB 적재
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 분봉 수집
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Binance/DART 등 추가 소스
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 스케줄러 자체 내장 (현재는 외부 트리거 방식)
  → 잔존: `docs/reference/prd/quant-worker.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: # PRD — Paper Trading System
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 목적
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: 모의투자(로컬/KIS) + 실거래(KIS/Upbit) 를 통합 운영하는 알고리즘 트레이딩 플랫폼.
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: 시장 데이터 수집 → 전략 실행 → 주문/체결/정산 → 포트폴리오 분석 전 과정을 커버한다.
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 서비스 구성
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: | 서비스 | 역할 |
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: | collector-api | 시장 데이터 수집·구독 관리·Redis 시세 발행 |
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: | quant-worker | 일봉 OHLCV 배치 수집 (pykrx/yfinance) |
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: | trading-web | 운영 대시보드 UI |
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 핵심 기능 (MVP)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 계좌 생성 및 예수금 관리 (입출금, 원장)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 주문 생성/체결/취소 — LOCAL / KIS_PAPER / KIS_LIVE 3모드
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 실시간 시세 수집 (KIS WebSocket) → Redis Pub/Sub → 체결 엔진 트리거
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 일봉 OHLCV 수집 및 조회 (pykrx, yfinance, 2010~현재)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 매크로 지표 수집 (FRED)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 운영 대시보드 (구독 관리, OHLCV 차트, 매크로 조회)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## MVP 제외
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 전략 자동 실행 / 백테스트 엔진
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Upbit 실거래 어댑터
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - DART/EDGAR 공시 수집
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 뉴스/감성 분석 파이프라인
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 분봉 데이터 수집
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 세금 정산 자동화
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 다중 사용자 / 권한 관리
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 서비스 간 데이터 흐름
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: KIS WebSocket
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └─→ collector-api (RawEventPipeline)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├─→ Redis Hash  quote:{ticker}     (최신 시세)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └─→ Redis Pub/Sub  quote:{ticker}  (체결 트리거)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └─→ trading-api (QuoteEventListener → LocalMatchingEngine)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: collector-api HTTP API
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └─→ quant-worker POST /collect/daily
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └─→ PostgreSQL market_daily_ohlcv  (일봉 적재)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: trading-api → collector-api POST /api/internal/subscriptions/{ticker}
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: (주문/포지션 생성 시 자동 구독 요청)
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: # PRD — trading-api
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 역할
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: 계좌·주문·체결·포지션·정산·전략 실행 도메인 서비스.
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 아키텍처
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 디렉토리 구조
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: > 옛 PRD 시점의 그림이다. 실제 패키지 이름과 계층 자리(Redis 리스너·컨트롤러 같은 진입점은 presentation)는 `rules/backend-api.md` 의 «계층과 포트» 절이 이긴다.
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: src/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── main/kotlin/com/papertrading/trading/
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── domain/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── account/        Account, AccountLedger, RiskPolicy, PendingSettlement
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── order/          Order, Execution, Settlement
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   └── position/       Position
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── application/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── account/        AccountCommandService, AccountQueryService, RiskPolicyService
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── order/          OrderCommandService, OrderQueryService, LocalMatchingEngine, ExecutionProcessor
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   └── position/       PositionQueryService
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── infrastructure/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── external/kis/   KisOrderRestClient, KisTokenManager, KisPaperOrderExecutor
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   ├── redis/          RedisMarketQuoteAdapter, QuoteEventListener
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: │   └── persistence/    JPA Repository 구현체
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── interfaces/
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── http/           OrderController, PositionController, AccountController
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 패턴
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Clean Architecture: presentation → application → domain ← infrastructure
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Strategy Pattern: OrderExecutionPort (LOCAL / KIS_PAPER / KIS_LIVE)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Aggregate Root: Account, Order, Position (도메인 메서드로만 상태 변경)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Pessimistic Lock: 입출금 (SELECT FOR UPDATE, timeout 3000ms)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Optimistic Lock: Order (@Version)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ### 데이터 흐름
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: HTTP 요청
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → OrderController
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → OrderCommandService (예수금 잠금, 멱등성 체크)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → OrderExecutionPort.submit()
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── LOCAL: LocalMatchingEngine 즉시 체결 시도
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ├── KIS_PAPER: KisOrderRestClient → KIS REST API
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: └── KIS_LIVE: KisOrderRestClient → KIS REST API
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: Redis Pub/Sub quote:{ticker}
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → QuoteEventListener
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → LocalMatchingEngine.tryMatch(ticker)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: → ExecutionProcessor (단일 트랜잭션: Order→Execution→Position→Account→Ledger)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 핵심 기능 (MVP)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 계좌 CRUD + 입출금 (멱등, 비관적 락)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 주문 생성/취소/조회 (시장가/지정가, DAY/GTC/IOC/FOK/GTD)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - LOCAL 체결 엔진 (Redis Pub/Sub 트리거 + 30초 보조 스케줄러)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - KIS_PAPER 체결 (3초 폴링)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 포지션 조회 (평균단가, 평가금액, 수익률)
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 리스크 정책 관리
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: ## 미구현 (제외)
  → 잔존: `docs/reference/prd/collector-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 정산 손익 조회 API
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 포트폴리오 조회 API
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 전략 등록/실행 API
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - Upbit 실거래 어댑터
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 분봉/틱 데이터 연동
  → 잔존: `docs/reference/prd/trading-api.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

- 삭제: - 세금 정산 자동화
  → 잔존: `docs/reference/prd/paper-trading.md` 같은 줄(설명 본문을 규칙 파일에서 떼어 옮김, 사람 결정 2026-11-29)

## 공식 근거 대조

근거 문서: devkit `rules/common/guides/ai-doc-writing-how.md`(작성 표준)와 그 근거 `docs/research/ai-doc-official-guidance.md`.

- 이유(rationale) 보존: 새 조항 7개 모두 `Why:` 줄을 갖는다. 출처 없는 추정 이유는 넣지 않았고, 출처에 이유가 없던 5줄은 사람이 고른 안이다(2026-11-29). PRD 의 설계 이유(패턴·데이터 흐름)는 지우지 않고 `docs/reference/prd/` 로 옮겼다.
- 강조 서식: 두 파일 모두 전후 굵게 0곳. 새로 더하지 않았다.
- 골격(헤딩·불릿): 파일마다 pointer 머리말(그대로) · scope 줄 · `<!-- devkit:form v2 -->` · 목적 문단 · `## 조항` · 조항. PRD 문서는 원래 제목·절·코드 블록 그대로다.
- 분량 판정: 규칙 두 파일 268줄 → 43줄(PRD 설명 222줄이 `docs/reference/prd/` 네 파일로 옮겨감, 머리 출처 줄을 더해 230줄). 꼴 검사: `doc-form-check.js --root . --list` 레포 `rules/` 위반 합계 203 → 24, `rule-form-check.js --root .` 파일 2개 → 4개, 중복 후보 1쌍 판정됨(PTQ2↔PTG1). 수치는 devkit 1.3.0 도구 기준이다(1.4.0 에선 위반 204 → 25, 코드 리뷰 재측정).

## 리뷰 뒤 고침(2026-11-30 합동 리뷰 1회차)

합동 리뷰(코드·정합성) 막는 지적 0, 고칠 것 4건(코드 R1~R4)과 정합성 고칠 것 1건(S1, R1 과 같은 문제)을 같은 PR 에서 고쳤다. 실행 비교의 after 팔은 고치기 전 판인데, 과제가 닿는 PTG1·PTG4 는 고친 뒤 범위가 넓어지거나 같을 뿐 좁아지지 않아 다시 재지 않았다.

- PTG5(R1·S1, 회귀): README «주문 처리 흐름은 멱등»을 목적 문단의 «devkit FH1 이 정한다»에만 맡겼더니, `rule-pointer --list` 로 보면 devkit failure-handling 은 `OrderCommandService.kt` 에만 오고 `ExecutionProcessor.kt`·`LocalMatchingEngine.kt` 에는 오지 않았다. 원문은 trading.md 본문이라 trading-api 모든 `.kt` 에 배달됐으니 배달을 좁힌 것이다. 조항 PTG5 로 되살리고 접수 FH1·잡 FH4·시세 이벤트 소비 FH5·외부 주문 호출 DA9 를 기호로 지목했다(사람 결정 2026-11-30 팝업). 고친 뒤 `ExecutionProcessor.kt` 에 PTG5 가 배달됨을 `rule-pointer --list` 로 확인했다.
- 증거 문서(R2·S1): «devkit failure-handling pointer 가 `.kt`·`.py` 에 닿음»은 측정과 달라 지웠다.
- PTG4 Why(R3): «변경마다 원장 항목(`AccountLedger`)»이 주문·포지션 변경까지 현금 원장 행을 요구하는 것으로 읽혀, «변경마다 기록과 이벤트(예: 예수금 변경은 `AccountLedger` 항목)»로 고쳤다.
- PTG1(R4): devkit DD13 괄호 요약 «Money 를 float 로 두지 않음»이 DD13 의 원시 타입·값 객체 부분을 빠뜨려, 요약을 빼고 «DD13 을 금액 계산까지 좁힌다»로 기호만 지목했다.
- 증거 문서(R5·S4): 순삭제 182줄이 게이트 기준 수임을 밝히고, AGENTS.md 생성 표를 «무엇이 바뀌었나»에 적었다.
- findings 로 넘긴 후속: `docs/adr/rule-migration-2026-11-21.md` 의 trading.md 줄 번호 참조 어긋남(R6, 이사 시점 기록), `rules/backend-api.md:12` 의 같은 DD13 요약(R4 기존분), PTG1 Why 안의 우선순위 문장 자리(S3), collector PRD 그림 위 주석 한 줄 바꿈(S2, 대조표에 밝힘), `rules/backend-api.md` 머리 «devkit 은 Kotlin 에 팀 규칙을 자동 전달하지 않는다» 가 파일마다 다른 실측과 어긋남(정합성 참고).

## 리뷰 뒤 고침(2026-11-30 재리뷰 2회차)

R1·R3·R4 는 닫힘. 1회차 고침이 만든 새 지적 둘을 같은 PR 에서 고쳤다.

- PTG5 Why(N1): 1회차 Why «Redis 트리거와 30초 보조 스케줄러 두 길로 같은 주문을 다시 봄»은 PRD 와 `LocalMatchingScheduler.kt` 머리 주석만 따른 것이었다. 실제 스케줄러(`cancelExpiredGtdOrders`, `fixedDelay = 30_000`)는 GTD 만료 취소만 하고 재매칭 코드는 없다. Why 를 코드 경로로 바꿨다: 시세 tick 마다 `QuoteEventListener` 가 `LocalMatchingEngine.tryMatchPendingOrders` 로 같은 PENDING·PARTIAL 주문을 다시 매칭하고, GTD 만료 취소 스케줄러도 같은 주문을 건드린다.
- PTG5 본문(N2): «Redis 시세 이벤트 소비는 FH5»를 뺐다. FH5 는 ack·재전달이 있는 소비자 규칙이라 ack 가 없는 Redis Pub/Sub 에 맞지 않고, 원문에 없는 동작을 지목했다. 남은 지목은 접수 FH1·잡 FH4·외부 주문 호출 DA9 다.
