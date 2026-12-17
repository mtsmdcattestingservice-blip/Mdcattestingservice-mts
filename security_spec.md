# MTS MDCAT Mastery — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict UID Ownership**: Every `/users/{userId}` document MUST have `data.uid == userId` and valid ID format (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
2. **No Self-Privilege Escalation on Create**: A non-admin user creating their own `/users/{uid}` document MUST be email-verified (`request.auth.token.email_verified == true`), MUST set `role == 'student'` and `status == 'active'`, and MUST supply server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. **No Self-Privilege Escalation on Update**: A non-admin owner updating their own `/users/{uid}` document MAY ONLY modify `['displayName', 'phone', 'updatedAt']`. They CANNOT alter `role`, `status`, `uid`, `email`, `studentId`, or `createdAt`.
4. **PII Isolation**: `/users/{userId}` contains PII (`email`, `phone`). Only `isOwner(userId)` or `isAdmin()` may `get` a user document. Only `isAdmin()` may `list` `/users`.
5. **Verified Admin & Bootstrap Super Admin**: `isAdmin()` verifies either:
   - The verified bootstrap Super Admin email (`request.auth.token.email == 'mtsmdcattestingservice@gmail.com' && request.auth.token.email_verified == true`), OR
   - An existing `/users/$(request.auth.uid)` document with `role in ['admin', 'super_admin']` and `status == 'active'` (and `email_verified == true`).
6. **Temporal Integrity**: `createdAt` is immutable on update (`incoming().createdAt == existing().createdAt`) and `updatedAt == request.time`.
7. **Default Deny**: Any unmatched path (including `/test/connection` or unknown collections) returns `PERMISSION_DENIED`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Anonymous `get(/users/uid_student_1)` -> DENIED.
2. **Cross-User PII Read**: Student A `get(/users/uid_student_2)` -> DENIED.
3. **Student Collection Scraping**: Student A `list(/users)` -> DENIED.
4. **Self-Assigned Admin on Create**: Student A creates `/users/uid_student_A` with `{ role: 'admin', status: 'active', ... }` -> DENIED.
5. **Self-Assigned Teacher/Staff on Create**: Student A creates `/users/uid_student_A` with `{ role: 'teacher', status: 'active', ... }` -> DENIED.
6. **Self-Escalation on Update**: Student A updates `/users/uid_student_A` changing `role` to `'super_admin'` -> DENIED.
7. **Self-Unsuspend Attack**: Suspended Student A updates `/users/uid_student_A` changing `status` from `'suspended'` to `'active'` -> DENIED.
8. **Shadow Field Injection**: Student A updates `/users/uid_student_A` adding `{ isAdmin: true }` -> DENIED.
9. **Identity Spoofing on Create**: Student A creates `/users/uid_victim` with `uid: 'uid_student_A'` or `uid: 'uid_victim'` -> DENIED.
10. **Email Spoofing Admin Bypass**: Unverified account with `email: 'mtsmdcattestingservice@gmail.com'` and `email_verified: false` attempts `list(/users)` -> DENIED.
11. **Resource Exhaustion / Value Poisoning**: Student A sets `displayName` to a 5,000-character string or injects a 500-char invalid `userId` -> DENIED.
12. **Timestamp Forgery & Immutable Field Tampering**: Student A mutates `createdAt` or sets `updatedAt` to a client-forged date instead of `request.time` -> DENIED.
