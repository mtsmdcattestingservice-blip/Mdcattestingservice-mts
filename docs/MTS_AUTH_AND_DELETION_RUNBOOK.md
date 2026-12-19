# MTS MDCAT Mastery — Internal Authentication, Account Persistence & Permanent Deletion Runbook

> **Audience:** MTS Engineering & Super Admin / Admin Operations  
> **Scope:** Internal operational notes covering Student Account Lifecycle, Permanent Identity Mapping, Permanent Admin Deletion, Account Health Audits, and Recovery Procedures. *(This document is internal engineering documentation and does not alter any student-facing Notes.)*

---

## 1. Student Account Lifecycle

```text
Admin Allocation (POST /api/admin/students + Firestore sync)
        ↓
Permanent ACTIVE Account (1:1 Student ID → Stable UID → Persistent Profile)
        ↓
Student Login #1 (POST /api/auth/student-login / Firebase Auth)
        ↓
Student Logout (POST /api/auth/logout + Firebase signOut — ends session ONLY)
        ↓
Repeated Future Logins (#2, #3, #N, after refresh/reopen/token refresh)
        ↓
Admin Suspension / Archival (PATCH /api/admin/students/:id/status or /access-id)
        ↓
Admin Reactivation (PATCH /api/admin/students/:id/status -> ACTIVE)
        ↓
Admin Permanent Deletion (DELETE /api/admin/students/:id + Firestore delete & tombstone)
```

### Key Lifecycle Invariants
- **Permanent Allocation:** Once provisioned and verified `LOGIN_READY`, a student account remains `ACTIVE` across repeated logins, logouts, browser refreshes, browser restarts, and token refreshes until an authorized Admin explicitly suspends, archives, or permanently deletes it.
- **Logout Isolation:** Logging out clears only the browser session (`signOut(auth)` and HttpOnly `mts_session` cookie). It never deletes or modifies the Student ID, UID, `studentIdMappings`, Firestore profile, or `accountStatus`.
- **No Self-Signup / No Auto-Recreation:** Public student self-registration (`POST /api/auth/register`) returns `403`. Neither `resolveFirestoreUserProfile()` nor `POST /api/auth/firebase-session` auto-creates or resurrects missing or deleted student accounts.

---

## 2. Authentication Identity Architecture

Every student account is governed by a strict one-to-one permanent relationship:

```text
Normalized Student ID (e.g., MTS-2026-001)
        ↓
Permanent Account Mapping
  • Express DB: `studentIdMappings[normalizedStudentId]`
  • Firestore:  `/studentAccounts/{normalizedStudentId}`
        ↓
Immutable Stable Auth UID (`uid`)
        ↓
Persistent Student Profile
  • Express DB: `students[]` (`id === uid`)
  • Firestore:  `/users/{uid}` and `/students/{uid}`
```

### Normalization Rules (`src/utils/studentIdentity.ts`)
- `normalizeStudentId(raw)`: trims whitespace, collapses spaces around hyphens, removes internal whitespace, and converts to uppercase (e.g., `" mts - 2026 - 001 "` → `"MTS-2026-001"`).
- `normalizeEmail(raw)`: trims whitespace and converts to lowercase.
- Both provisioning and login invoke the exact same shared normalization functions so case or spacing variations never fail lookup.

### Provisioning Verification Gate
Before reporting allocation success, `POST /api/admin/students` (and `provisionFirestoreStudentAccount` when a Firebase Admin is signed in) verifies:
1. Normalized Student ID and email uniqueness across both active profiles and `studentIdMappings`.
2. Stable Auth UID creation (using a secondary Firebase Auth app when Firebase Admin is active so the Admin remains logged in).
3. Atomic persistence of profile (`ACTIVE`) and permanent `Student ID → UID` mapping (`ACTIVE`).
4. Post-write 3-way consistency verification (`profile exists`, `mapping exists`, `mapping.uid === profile.id`, `evaluateStudentAccountHealth === LOGIN_READY`). Any failure rolls back atomically so no partial records are committed.

### Internal Login Diagnostic Codes
| Internal Code | Meaning | Safe Student-Facing Message |
|---|---|---|
| `ACCOUNT_NOT_FOUND` | Neither mapping nor profile exists (or account was permanently deleted) | `Invalid Student ID or password.` |
| `INVALID_CREDENTIALS` | Account exists and is healthy, but entered password hash failed verification | `Invalid Student ID or password.` |
| `ACCOUNT_SUSPENDED` | Account or Access ID was explicitly suspended/deactivated by Admin | `Your account is currently inactive. Please contact MDCAT Testing Service.` |
| `ACCOUNT_ARCHIVED` | Account was explicitly archived by Admin | `Your account is currently inactive. Please contact MDCAT Testing Service.` |
| `MAPPING_NOT_FOUND` | Profile exists but `studentIdMappings[normalizedStudentId]` is missing | `We could not verify your account right now. Please contact MDCAT Testing Service.` |
| `PROFILE_NOT_FOUND` | Mapping exists but matching profile record is missing | `We could not verify your account right now. Please contact MDCAT Testing Service.` |
| `UID_MISMATCH` | Mapping UID and Profile UID disagree | `We could not verify your account right now. Please contact MDCAT Testing Service.` |
| `AUTH_IDENTITY_NOT_FOUND` | Profile exists without a valid authentication credential/hash | `We could not verify your account right now. Please contact MDCAT Testing Service.` |
| `AUTH_SERVICE_FAILURE` | Upstream authentication service unavailable | `We could not verify your account right now. Please contact MDCAT Testing Service.` |
| `DATABASE_FAILURE` | Database persistence/query failure | `We could not verify your account right now. Please contact MDCAT Testing Service.` |

---

## 3. Permanent Deletion Lifecycle

Permanent deletion is restricted strictly to verified `admin` and `super_admin` actors (enforced server-side on `DELETE /api/admin/students/:id` and in `firestore.rules`).

### Execution Sequence
1. **Admin Confirmation:** Admin clicks **Delete Student** in the Admin Student Management table (or User Directory), reviews the target Student Name + Student ID + Email, and confirms permanent deletion.
2. **Identity & Authorization Check:** Backend validates Admin/Super Admin session, blocks deletion of system administrator accounts, resolves the exact student by `uid` and normalized `studentId`, and verifies `confirmStudentId`, `expectedUid`, and `studentIdMappings[normalizedStudentId].uid` all match (`409 UID_MISMATCH` on any discrepancy).
3. **Complete Removal & Tombstone Lockout:**
   - Removes the student profile from `db.students`.
   - Removes all matching entries from `db.studentIdMappings`.
   - Removes student-owned linked records (`questionAttempts`, `flpResults`, `studyTimetables`, `revisionTasks`, `studentContentExposures`, `managedTestAttempts`, `noteDownloadEvents`, `examIntegrityIncidents`, `studentActivityEvents`).
   - Records an immutable deletion tombstone in `deletedStudentTombstones`, which immediately invalidates any active `mts_session` cookie inside `readMtsSession()`.
   - When a verified Firebase Admin is signed in, deletes Firestore `/users/{uid}`, `/students/{uid}`, and `/studentAccounts/{normalizedStudentId}` and writes `/deletedStudents/{uid}` (enforced by `isNotDeleted(uid)` in `firestore.rules` so deleted credentials can never recreate a profile).
4. **Idempotency & Partial Recovery:**
   - Retrying deletion for an already-tombstoned student safely returns `200` (`alreadyDeleted: true`, `DELETION_SUCCESSFUL`).
   - If a profile was removed in an interrupted attempt while an orphaned mapping remained, retrying deletion removes the orphaned mapping, records the tombstone, and verifies completion.
5. **Post-Deletion Verification:**
   - Confirms profile absence, mapping absence, and active session revocation before returning `DELETION_SUCCESSFUL`.
   - UI displays **`Student account permanently deleted successfully.`** only when verification passes; otherwise it displays **`Delete incomplete — repair required.`** and logs `DELETE_FAILURE`.

---

## 4. Account Health Classifications & Admin Recovery Procedures

`GET /api/admin/account-health` inspects every student account against all identity, mapping, UID, credential, status, and uniqueness invariants and classifies each record as:
- **`HEALTHY`**: All checks pass; account is `LOGIN_READY`.
- **`WARNING`**: Non-blocking derived-field or hygiene issue (e.g., missing optional metadata).
- **`REPAIR REQUIRED`**: Deterministic repairable issue (e.g., missing unambiguous `studentIdMappings` entry, un-normalized Student ID casing, missing default `customTestSlots`).
- **`CRITICAL`**: Identity conflict or broken credential (`UID_MISMATCH`, duplicate Student ID/UID, missing password hash, missing profile). Marked `reviewRequired: true` and **never auto-deleted**.

### Recovery Procedures by Defect

| Defect Reported | Safe Recovery Action |
|---|---|
| **`MAPPING_NOT_FOUND` (`MAPPING_MISSING`)** | If exactly one unambiguous student profile owns that Student ID, run `POST /api/admin/account-health/:id/repair` to recreate `studentIdMappings[normalizedStudentId]` bound to the existing stable `uid`. Never create a new UID. |
| **`UID_MISMATCH`** | Marked `CRITICAL / REVIEW REQUIRED`. Do **not** auto-delete. Inspect both `studentIdMappings[normalizedStudentId]` and `students[]` (and Firestore `/studentAccounts` vs `/students`) to confirm the authoritative UID before manually correcting the mismatched reference. |
| **`PROFILE_NOT_FOUND` (`PROFILE_MISSING`)** | Marked `CRITICAL / REVIEW REQUIRED`. Verify whether the student was intentionally deleted (`deletedStudentTombstones` / `/deletedStudents/{uid}`). If deleted, run idempotent `DELETE /api/admin/students/:id` to purge any orphaned mapping. If active, restore the profile under the original `uid`. |
| **`AUTH_IDENTITY_NOT_FOUND`** | Have an authorized Admin set a fresh password via `PATCH /api/admin/students/:id/status` (using the existing Student ID and stable `uid`), which generates a valid `scrypt` password hash without changing the Student ID or UID. |
| **`DELETION_INCOMPLETE` (`DELETE_FAILURE`)** | Re-run **Delete Student** for the target Student ID. The idempotent deletion endpoint automatically completes partial-deletion cleanup (removing any orphaned mapping and writing the lockout tombstone) and re-runs verification before reporting success. |
