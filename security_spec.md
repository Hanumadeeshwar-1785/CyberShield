# CyberShield Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Collection-wide `list` on `/users` is strictly denied to prevent PII enumeration.
3. `UserProfile` documents require exact key allowlists, immutable `uid` and `createdAt`, and server-enforced `request.time` timestamps.
4. `SecurityActivity` documents under `/users/{userId}/activities/{activityId}` require an existing parent `/users/{userId}` document owned by `request.auth.uid`, immutable activity history (append + owner delete only), and strict bounds on `action`, `label`, `detail`, and `sizeBytes`.
5. No plaintext passwords, encryption keys, or raw file payloads are ever stored in Firestore.

## Adversarial Test Cases ("Dirty Dozen" Payloads)
1. Unauthenticated read/write to `/users/user_1` -> PERMISSION_DENIED
2. Unverified email (`email_verified: false`) write to `/users/user_1` -> PERMISSION_DENIED
3. Cross-tenant `get` on `/users/other_uid` -> PERMISSION_DENIED
4. Collection `list` on `/users` -> PERMISSION_DENIED
5. Shadow field injection (`{ ...validProfile, isAdmin: true }`) -> PERMISSION_DENIED
6. Forged `uid` mismatch (`{ ...validProfile, uid: "victim" }`) -> PERMISSION_DENIED
7. Client-forged `createdAt` or `updatedAt` timestamp -> PERMISSION_DENIED
8. Out-of-bounds `defaultIterations` (`50` or `99999999`) -> PERMISSION_DENIED
9. Invalid `theme` enum (`"neon-hack"`) -> PERMISSION_DENIED
10. Oversized `label` (>160 chars) or negative `sizeBytes` in `activities` -> PERMISSION_DENIED
11. Mutating immutable `createdAt` or `uid` on profile `update` -> PERMISSION_DENIED
12. Creating an activity under `/users/{userId}/activities/{invalid!id}` or without parent user document -> PERMISSION_DENIED
