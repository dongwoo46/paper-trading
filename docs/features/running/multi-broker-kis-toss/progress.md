# Progress — multi-broker-kis-toss

> **One feature's status and implementation checklist.** (The old whole-repo PROGRESS board, split *per feature* — each owns only its own.)
> **Who holds it is not in this document** — the runtime store outside the repo owns that (`node tools/feature-claim.js`; the `session-scope` hook reads it to keep one feature = one session). A hold means something only on the same machine at the same time, so it is not a value that belongs in git.

## 현황

| Item | Value |
|---|---|
| 상태 | 🟡 진행중 |
| 단계 | — |
| 브랜치 | feature/multi-broker-kis-toss |
| worktree | /Users/dongwoo/Desktop/paper-trading/.worktrees/multi-broker-kis-toss |
| 갱신 | 2026-11-16T01:09:57.837Z |

> The table keys and the `상태` vocabulary stay Korean — tools read them as literals (`progress-board` meta keys, `feature-status` reads the `갱신` cell). Everything else in this document is prose: write it in Korean (C7, 2026-11-11).
>
> `상태`·`단계` are synced from the `state.md` that `step-scaffold` creates at implementation start (progress-sync hook). `브랜치`·`worktree`·`갱신` are stamped when work begins (session-scope hook). You do not fill these by hand.
>
> ⚠ **The `상태` cell takes fixed vocabulary only** — `시작전` · `설계만` · `진행중` · `막힘` · `완료` (development done, awaiting the move to done) · `중단` (dropped). Do not write prose there; change it with `node tools/progress-board.js set <feature-name> <status>` (exact match only — free prose is rejected). The release gate ([`feature-status`](../../../../tools/feature-status.js)) reads this cell as a *declaration* to stand up `완료`·`중단`, so a free sentence stops the release as "not vocabulary". Context and detail go in the body below, at any length.
>
> **Closing (`완료`·`중단`) is a human's call only** — the automatic stamps (session hold, state.md sync) write progress status and never overwrite a closing declaration. "Every step finished" and "this feature is done" are different judgements (PR merge and verification remain).

## 완료 기준

> Conditions a person can judge, confirmed by the human before code changes. Write them with the `set` command of `tools/done-criteria.js` (or `from-spec` when the spec has §10); do not hand-write the `확정:` line. `progress-gate` blocks a code-changing turn without it, `done-ask-gate` checks the `결과` cells before `gh pr create`, and the done move requires every row `통과` unless a human approves a `완료 게이트 예외:` line with a reason. Korean labels are tool-read literals. Results: `대기` · `통과` · `실패` · `측정 실패`. Axis column `축`: `화면` · `기타`, part of the confirmed hash; a `화면` row passes only on a run output, not a test file, commit, PR or URL.

## 완료

- [ ] (e.g.) Design analysis · design-token mapping

## 진행중

- [ ] (e.g.) Review the permission logic

## 대기

- [ ] (e.g.) Verify node values against the implementation

<!-- devkit:rule-verified docs/eval/rule-change/2026-11-11-doc-language-korean-default.md -->
