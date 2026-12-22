# Security Summary

**Reviewed Files**: 9
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Activity Log Access Control | `api/index.ts`, `src/components/ActivityLogDrawer.tsx` | 2816 | `GET /api/logs` allowed unauthenticated callers to read internal change logs and edit details. | Medium | Fixed | Protected `GET /api/logs` with `requireStaffAuth`, switched drawer requests to `staffFetch`, and added a clean staff sign-in prompt when locked. |
| Audit Trail on Log Clearing | `api/index.ts`, `src/components/ActivityLogDrawer.tsx` | 2915 | `DELETE /api/logs` wiped all activity records without keeping any trace that a clear occurred. | Medium | Fixed | Counts removed entries and immediately writes a `logs_cleared` audit record with count and timestamp, then refreshes the drawer view. |
| Spreadsheet Formula Injection | `src/utils/formatters.ts`, `src/utils/overallExcelExport.ts`, `src/utils/positionNumbersExcelExport.ts`, `src/components/ActivityLogDrawer.tsx` | 111 | Free-text fields (notes, special areas, position numbers, log summaries) starting with `=`, `+`, `-`, or `@` were exported raw into Excel/CSV files. | Low | Fixed | Added `sanitizeSpreadsheetCell` to prefix leading formula characters with `'` on exported text cells without changing numeric values or built-in formulas. |
| Error Exposure & Payload Sanitization | `api/index.ts` | 1348 | API catch blocks returned raw database error messages (`err.message`), `/api/status` exposed Project IDs on mismatch, and `PUT /api/workload-state` accepted unvalidated nested JSON. | Low | Fixed | Added `safeErrorMessage` to log details server-side and return generic Thai messages, removed Project IDs from mismatch messages, and sanitized `schools_data`/`signoff_meta` objects with depth/key limits while stripping unsafe keys. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `api/index.ts` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `STAFF_ADMIN_PASSCODE` are read strictly from server-side `process.env` and never exposed to the browser. |
| Session Token Handling | `src/utils/api.ts` | Staff Bearer tokens remain in JS memory only and are never written to `localStorage` or `sessionStorage`. |
| Database Access | `supabase/schema.sql` | All tables enable RLS and revoke `anon` access; all queries go through the Express backend with parameterized Supabase SDK calls. |
| Safe UI Rendering | `src/components/*.tsx` | All school data, notes, and logs render through safe React text bindings with zero `dangerouslySetInnerHTML`. |
| Cross-Origin Write Guard | `api/index.ts` | `verifySameOrigin` blocks cross-origin non-GET `/api` requests, and response headers include `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`. |

> **Follow-Up Recommended (Manual Secrets Setup)**: Configure `STAFF_ADMIN_PASSCODE` and `AUTH_SESSION_SECRET` in Settings -> Secrets before sharing the app publicly so first-run setup cannot be claimed externally and staff sessions stay valid across server restarts.

## PoC Verification

### Unauthenticated Access to Activity Logs

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication on Log Endpoint |
| Impact | Medium |
| Affected File | `api/index.ts:2816` |
| Test Scenario | Unauthenticated `GET /api/logs?limit=500` request without a staff Bearer token. |

#### How It Was Fixed
Added `requireStaffAuth` middleware to `GET /api/logs` and updated `ActivityLogDrawer` to require staff sign-in before calling `staffFetch('/api/logs...')`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller sends `GET /api/logs` without `Authorization: Bearer ...` header. | Enters `requireStaffAuth` (`api/index.ts:2816`) |
| 2 | `verifyStaffToken` returns `{ valid: false }`. | Rejected before querying Supabase |
| 3 | Route returns HTTP `401` with `authRequired: true`. | **Blocked Safely** |

#### Conclusion
**Fix Verified** - Activity logs can no longer be read without a valid staff session token, while executive read-only views remain accessible.

### Spreadsheet Formula Injection in Exports

#### Summary
| Field | Value |
|---|---|
| Issue Type | CSV / Excel Formula Injection |
| Impact | Low |
| Affected File | `src/utils/formatters.ts:111` |
| Test Scenario | School note set to `=SUM(1+1)` exported via Excel or Activity Log CSV. |

#### How It Was Fixed
Introduced `sanitizeSpreadsheetCell` and applied it to all free-text cells in `overallExcelExport.ts`, `positionNumbersExcelExport.ts`, and `ActivityLogDrawer.tsx` CSV export.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Free-text cell value `=SUM(1+1)` enters `sanitizeSpreadsheetCell`. | Matches leading `[=+\-@\t\r]` |
| 2 | Helper returns `'=SUM(1+1)` as literal text. | Formula execution neutralized |
| 3 | Workbook/CSV downloads with plain-text cell value. | **Handled Safely** |

#### Conclusion
**Fix Verified** - User-supplied notes and labels starting with formula trigger characters are rendered strictly as plain text when opened in spreadsheet software.
