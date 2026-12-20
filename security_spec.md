# Security Specification — Terapi Bang Dhona Reviews

## Data Invariants
1. Every document in `/reviews/{reviewId}` contains only: `name`, `service`, `rating`, `comment`, `authorId`, `createdAt`.
2. No PII (`email`, `phone`, `address`) is stored in `/reviews`.
3. `name` is 1–60 chars; `comment` is 5–500 chars; `rating` is an integer in `[1, 5]`; `service` is one of the 5 allowed labels.
4. `authorId` must equal `request.auth.uid` on creation; `createdAt` must equal `request.time`.
5. Only verified authenticated users (`request.auth.token.email_verified == true`) can create reviews.
6. Reviews are immutable (`allow update: if false;`).
7. Only the review author (`existing().authorId == request.auth.uid`) or verified admin (`sagamap.15@gmail.com`) can delete a review.
8. List queries are strictly bounded (`request.query.limit <= 50`).

## Dirty Dozen Payloads (Must All Return `PERMISSION_DENIED`)
1. Unauthenticated create `{ name: "Anon", service: "Pijat Terapi", rating: 5, comment: "Bagus sekali", authorId: "x", createdAt: serverTimestamp() }`.
2. Unverified email create (`email_verified: false`).
3. Spoofed `authorId` (different from `request.auth.uid`).
4. Shadow/ghost field injection (`isVerified: true` or `role: "admin"`).
5. Out-of-range rating (`rating: 6` or `rating: 0`).
6. Non-integer rating (`rating: 4.5` or `rating: "5"`).
7. Empty/oversized name (`name: ""` or 61+ chars).
8. Too-short/oversized comment (`comment: "ok"` or 501+ chars).
9. Invalid service string (`service: "Other"`).
10. Client-forged `createdAt` timestamp (not equal to `request.time`).
11. Any `update` request on an existing review.
12. Delete request by a non-owner non-admin user, or unbounded `list` query without `limit <= 50`.
