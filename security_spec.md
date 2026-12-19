# Security Specification — APEX VELOCITY 3D & APEX INTELLIGENCE ENGINE

## 1. Data Invariants
1. **Default Deny**: Every unmatched Firestore path denies read and write.
2. **Verified Identity**: Only authenticated Google users (`request.auth != null && request.auth.token.email_verified == true`) may read or write their own `/players/{uid}` tree.
3. **Strict Owner Isolation**: Path `uid` must match `request.auth.uid`; `ownerId` inside every document must match `uid` and `request.auth.uid` and is immutable.
4. **No Collection Enumeration**: `allow list: if false;` on `/players` and `/players/{uid}/private`. Bounded `allow list` on AIE subcollections strictly enforces `isOwner(uid) && resource.data.ownerId == request.auth.uid`.
5. **PII Isolation**: `email`, `photoURL`, and `provider` live strictly under `/players/{uid}/private/account`.
6. **Master Gate**: All subcollection creates require parent `/players/{uid}` (`exists` / `existsAfter`).
7. **Anti-Update-Gap & Shadow Field Guard**: Every create/update validates through standalone blueprint helpers (`isValidPlayerSave`, `isValidPlayerAccount`, `isValidDailyChallenge`, `isValidCoachHistory`, `isValidRewardTransaction`).
8. **Terminal State Locking & Immutable Ledger**:
   - Once a daily challenge reaches `claimed` or `expired`, no further updates are permitted.
   - `coachHistory` and `rewardTransactions` disallow updates and deletes.
   - Creating `rewardTransactions/tx-{challengeId}` requires `dailyChallenges/{challengeId}` transitioning atomically from `completed` to `claimed` (`get` + `getAfter`), exact matching `rewardCredits` / `rewardXp`, and exact `balanceBefore` / `balanceAfter` matching `/players/{uid}`.
9. **ID Poisoning Guard**: `isValidId()` enforces `^[a-zA-Z0-9_\-]+$` (length `1..128`).
10. **Zero External Generative AI**: Zero Gemini SDKs, API keys, endpoints, or generative model calls anywhere in frontend, Express backend, or Cloud Functions.

## 2. Attack Payloads Blocked
1. Unauthenticated read/write to any `/players/{uid}` path.
2. Unverified email token (`email_verified: false`).
3. Cross-user `get` or `list` across `/players/{otherUid}/...`.
4. Shadow / ghost field injection (`isAdmin: true`, `bonusCredits: 99999`).
5. Forging `ownerId`, `challengeId`, `txId`, or immutable `createdAt` / `rewardCredits`.
6. Forged past/future client timestamps instead of `request.time`.
7. Duplicate reward claim (`tx-{challengeId}` already exists or challenge already `claimed`).
8. Reward transaction whose `balanceAfter` does not equal `balanceBefore + rewardCredits` or disagrees with `/players/{uid}`.
9. Claiming an incomplete (`progressValue < targetValue`) or expired challenge.
10. Forged negative credits, invalid bike IDs, or oversized string/array payloads.
11. Arbitrary UID injection in `/api/aie/*` request bodies (backend exclusively uses verified Firebase ID token UID).
12. Rapid request bursts (`UserRateLimiter` per UID + in-flight duplicate lock).
