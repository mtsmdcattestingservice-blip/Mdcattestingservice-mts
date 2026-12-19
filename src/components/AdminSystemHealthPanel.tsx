import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';

type HealthStatus = 'HEALTHY' | 'WARNING' | 'REPAIR_REQUIRED' | 'CRITICAL';

interface SubsystemStatus {
  id: string;
  name: string;
  status: HealthStatus;
  summary: string;
  metrics?: Record<string, unknown>;
}

interface InternalErrorRecord {
  id: string;
  timestamp: string;
  service: string;
  operation: string;
  studentId?: string;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  requestId: string;
  errorCode: string;
  safeMessage: string;
  technicalMessage: string;
}

interface SystemHealthResponse {
  checkedAt: string;
  brand: string;
  tagline: string;
  overallStatus: HealthStatus;
  subsystems: SubsystemStatus[];
  aiMetrics: {
    model: string;
    providerStatus: string;
    totalRequests: number;
    successfulProviderCalls: number;
    fallbackServedCount: number;
    failedProviderCalls: number;
    lastSuccessAt: string | null;
    lastFailureAt: string | null;
    lastFailureCode: string | null;
    lastFailureSummary: string | null;
    avgLatencyMs: number;
  };
  qbankInventory: {
    sourceOccurrences: number;
    extractedMcqs: number;
    canonicalUnique: number;
    verified: number;
    published: number;
    quarantined: number;
    reviewRequired: number;
  };
  accountHealthSummary: {
    total: number;
    loginReady: number;
    repairRequired: number;
  };
  pendingNotificationsCount: number;
  openIssueReportsCount: number;
  recentInternalErrors: InternalErrorRecord[];
}

interface StudentAccountHealthItem {
  id: string;
  studentId: string;
  name: string;
  email: string;
  accountStatus: string;
  accessIdStatus: string;
  subscriptionStatus: string;
  status: 'LOGIN_READY' | 'REPAIR_REQUIRED';
  issues: string[];
  createdAt: string;
  lastLoginAt: string;
}

interface ZenoLiveTestResult {
  testedAt: string;
  requestId: string;
  totalLatencyMs: number;
  overallStatus: HealthStatus;
  providerStatus: string;
  model: string;
  checks: Array<{
    id: string;
    name: string;
    status: 'PASS' | 'WARN' | 'FAIL';
    latencyMs: number;
    detail: string;
  }>;
}

interface StudentAuthChainDiagnostic {
  enteredIdentifier: string;
  normalizedStudentId: string;
  storedStudentId?: string;
  databaseRecord: 'FOUND' | 'NOT_FOUND';
  uidMapping: 'FOUND' | 'NOT_FOUND';
  mappedUid: string | null;
  authIdentity: 'FOUND' | 'NOT_FOUND';
  authIdentityType?: string;
  canonicalAuthEmail?: string;
  contactEmail?: string | null;
  profile: 'FOUND' | 'NOT_FOUND';
  profileUid: string | null;
  uidMatches: boolean;
  accountStatus: string;
  accessIdStatus?: string;
  mappingStatus?: string | null;
  loginReady: boolean;
  classification: string;
  diagnosticCode: string;
  issues?: string[];
  reason: string;
}

function statusBadgeClass(status: HealthStatus | 'LOGIN_READY' | 'PASS' | 'WARN' | 'FAIL'): string {
  switch (status) {
    case 'HEALTHY':
    case 'LOGIN_READY':
    case 'PASS':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'WARNING':
    case 'WARN':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    case 'REPAIR_REQUIRED':
      return 'bg-orange-500/15 text-orange-300 border-orange-500/40';
    case 'CRITICAL':
    case 'FAIL':
    default:
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
  }
}

export const AdminSystemHealthPanel: React.FC = () => {
  const [health, setHealth] = useState<SystemHealthResponse | null>(null);
  const [accounts, setAccounts] = useState<StudentAccountHealthItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testingZeno, setTestingZeno] = useState(false);
  const [zenoTestResult, setZenoTestResult] = useState<ZenoLiveTestResult | null>(null);
  const [repairingId, setRepairingId] = useState<string | null>(null);
  const [repairNotice, setRepairNotice] = useState<string | null>(null);
  const [diagnoseQuery, setDiagnoseQuery] = useState('');
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);
  const [diagnosticResult, setDiagnosticResult] = useState<StudentAuthChainDiagnostic | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sysResp, accResp] = await Promise.all([
        fetch('/api/admin/system-health', { credentials: 'include' }),
        fetch('/api/admin/account-health', { credentials: 'include' }),
      ]);
      if (!sysResp.ok || !accResp.ok) {
        throw new Error('Administrator session required to load live system health.');
      }
      const sysData = (await sysResp.json()) as SystemHealthResponse;
      const accData = (await accResp.json()) as { accounts?: StudentAccountHealthItem[] };
      setHealth(sysData);
      setAccounts(Array.isArray(accData.accounts) ? accData.accounts : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load system diagnostics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRunZenoTest = async () => {
    setTestingZeno(true);
    setError(null);
    try {
      const resp = await fetch('/api/admin/zeno/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      if (!resp.ok) {
        throw new Error('Failed to execute Zeno AI diagnostic probe.');
      }
      const data = (await resp.json()) as ZenoLiveTestResult;
      setZenoTestResult(data);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Zeno AI test failed.');
    } finally {
      setTestingZeno(false);
    }
  };

  const handleRepairAccount = async (acc: StudentAccountHealthItem) => {
    setRepairingId(acc.id || acc.studentId);
    setRepairNotice(null);
    try {
      const targetKey = encodeURIComponent(acc.id || acc.studentId);
      const resp = await fetch(`/api/admin/account-health/${targetKey}/repair`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      const data = (await resp.json().catch(() => ({}))) as {
        success?: boolean;
        repairedFields?: string[];
        account?: StudentAccountHealthItem;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Account repair failed.');
      }
      setRepairNotice(
        data.repairedFields && data.repairedFields.length > 0
          ? `Repaired ${acc.studentId}: [${data.repairedFields.join(', ')}] — now ${data.account?.status || 'LOGIN_READY'}.`
          : `Verified ${acc.studentId} — status: ${data.account?.status || 'LOGIN_READY'}.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to repair account.');
    } finally {
      setRepairingId(null);
    }
  };

  const handleDiagnoseStudent = async (rawTarget: string) => {
    const cleanTarget = rawTarget.trim();
    if (!cleanTarget) return;
    setDiagnosingId(cleanTarget);
    setError(null);
    try {
      const resp = await fetch(
        `/api/admin/account-health/${encodeURIComponent(cleanTarget)}/diagnose`,
        { credentials: 'include' }
      );
      const data = (await resp.json().catch(() => null)) as StudentAuthChainDiagnostic | { error?: string } | null;
      if (!data || ('error' in data && !('diagnosticCode' in data))) {
        throw new Error((data && 'error' in data && data.error) || 'Unable to diagnose student account.');
      }
      setDiagnosticResult(data as StudentAuthChainDiagnostic);
      setDiagnoseQuery(cleanTarget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to diagnose student account.');
    } finally {
      setDiagnosingId(null);
    }
  };

  if (loading && !health) {
    return (
      <div className="bg-[#101B33] border border-slate-800 rounded-xl p-10 flex items-center justify-center gap-3 text-slate-300 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-teal-400" />
        <span>Auditing all 15 MTS production subsystems...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary Banner */}
      <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-teal-400" />
            <h2 className="text-lg font-bold text-white">MTS Master System Health & Audit</h2>
            {health && (
              <span
                className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold tracking-wide ${statusBadgeClass(
                  health.overallStatus
                )}`}
              >
                {health.overallStatus}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Real-time honest diagnostics across all 15 MTS subsystems — zero faked health or delivery statuses.
            {health?.checkedAt && ` Last audited: ${new Date(health.checkedAt).toLocaleString()}`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleRunZenoTest()}
            disabled={testingZeno}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D47C9] hover:bg-[#0A3BA8] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {testingZeno ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#F4B728]" />}
            <span>{testingZeno ? 'Testing Zeno AI...' : 'Test Zeno AI'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Audit</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-950/60 border border-rose-700/70 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {repairNotice && (
        <div className="rounded-xl bg-emerald-950/60 border border-emerald-700/70 px-4 py-3 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{repairNotice}</span>
        </div>
      )}

      {/* Zeno AI Live Health Panel + On-Demand Test Output */}
      {health && (
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F4B728]" />
                <span>MTS Zeno AI & Dani Guide — Live Health Diagnostics</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Model: <span className="font-mono-tabular text-teal-300">{health.aiMetrics.model}</span> · Upstream Provider:{' '}
                <span className="font-mono-tabular text-amber-300">{health.aiMetrics.providerStatus}</span>
              </p>
            </div>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              Requests: {health.aiMetrics.totalRequests} · Provider OK: {health.aiMetrics.successfulProviderCalls} · Grounded Fallback:{' '}
              {health.aiMetrics.fallbackServedCount} · Avg Latency: {health.aiMetrics.avgLatencyMs}ms
            </span>
          </div>

          {health.aiMetrics.lastFailureSummary && (
            <div className="rounded-lg bg-amber-950/40 border border-amber-700/50 px-3.5 py-2.5 text-xs text-amber-200">
              <strong>Latest Provider Diagnostic ({health.aiMetrics.lastFailureCode}):</strong>{' '}
              {health.aiMetrics.lastFailureSummary}
            </div>
          )}

          {zenoTestResult && (
            <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">
                  Live Zeno Diagnostic Suite ({zenoTestResult.totalLatencyMs}ms · Ref: {zenoTestResult.requestId})
                </span>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusBadgeClass(
                    zenoTestResult.overallStatus
                  )}`}
                >
                  {zenoTestResult.overallStatus}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {zenoTestResult.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="rounded-lg bg-[#0D162B] border border-slate-800 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-semibold text-white">{chk.name}</div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{chk.detail}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${statusBadgeClass(chk.status)}`}
                    >
                      {chk.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 15 Subsystems Health Matrix */}
      {health && (
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            <span>15-Subsystem Production Health Matrix</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {health.subsystems.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-white">{sub.name}</div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${statusBadgeClass(sub.status)}`}
                  >
                    {sub.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{sub.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* QBank Real Inventory Breakdown (Strictly Separate Counts) */}
      {health && (
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-400" />
            <span>QBank Real Inventory Breakdown (Separate Non-Merged Counts)</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: 'Source Occurrences', value: health.qbankInventory.sourceOccurrences },
              { label: 'Extracted MCQs', value: health.qbankInventory.extractedMcqs },
              { label: 'Canonical Unique', value: health.qbankInventory.canonicalUnique },
              { label: 'Verified', value: health.qbankInventory.verified },
              { label: 'Published', value: health.qbankInventory.published },
              { label: 'Quarantined', value: health.qbankInventory.quarantined },
              { label: 'Review Required', value: health.qbankInventory.reviewRequired },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg bg-slate-950/70 border border-slate-800 p-3 text-center"
              >
                <div className="font-mono-tabular text-base font-bold text-white">
                  {stat.value.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Student Account Health & One-Click Non-Destructive Repair */}
      <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-teal-400" />
              <span>Student Account Health & Non-Destructive Repair ({accounts.length})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Verifies stable UID, normalized unique Student ID, email mapping, password hash integrity, status flags, and 10 custom test slots.
            </p>
          </div>
          {health && (
            <div className="text-xs font-mono-tabular text-slate-300">
              LOGIN_READY: <span className="text-emerald-400 font-bold">{health.accountHealthSummary.loginReady}</span> · REPAIR_REQUIRED:{' '}
              <span className="text-amber-400 font-bold">{health.accountHealthSummary.repairRequired}</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleDiagnoseStudent(diagnoseQuery);
          }}
          className="flex flex-wrap items-center gap-2 bg-slate-950/60 border border-slate-800 rounded-lg p-3"
        >
          <Search className="w-4 h-4 text-teal-400 shrink-0" />
          <input
            type="text"
            value={diagnoseQuery}
            onChange={(e) => setDiagnoseQuery(e.target.value)}
            placeholder="Inspect Student ID or Email auth chain (e.g. MTS-2026-001)..."
            className="flex-1 min-w-[220px] bg-slate-900 border border-slate-700 rounded-md px-3 py-1.5 text-xs font-mono-tabular text-white focus:outline-none focus:border-teal-400"
          />
          <button
            type="submit"
            disabled={Boolean(diagnosingId) || !diagnoseQuery.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {diagnosingId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Diagnose Auth Chain</span>
          </button>
        </form>

        {diagnosticResult && (
          <div className="rounded-xl bg-slate-950/80 border border-slate-700 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-white font-mono-tabular">
                Auth Chain Diagnostic: {diagnosticResult.storedStudentId || diagnosticResult.normalizedStudentId}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusBadgeClass(
                    diagnosticResult.loginReady ? 'LOGIN_READY' : 'FAIL'
                  )}`}
                >
                  {diagnosticResult.diagnosticCode}
                </span>
                <button
                  type="button"
                  onClick={() => setDiagnosticResult(null)}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 font-mono-tabular text-[11px]">
              <div className="rounded bg-[#0D162B] border border-slate-800 p-2.5">
                <div className="text-slate-400">Normalized Student ID</div>
                <div className="text-teal-300 font-semibold">{diagnosticResult.normalizedStudentId}</div>
              </div>
              <div className="rounded bg-[#0D162B] border border-slate-800 p-2.5">
                <div className="text-slate-400">DB Record / Profile</div>
                <div className="text-white font-semibold">
                  {diagnosticResult.databaseRecord} · UID: {diagnosticResult.profileUid || 'NONE'}
                </div>
              </div>
              <div className="rounded bg-[#0D162B] border border-slate-800 p-2.5">
                <div className="text-slate-400">UID Mapping</div>
                <div className="text-white font-semibold">
                  {diagnosticResult.uidMapping} · Match: {diagnosticResult.uidMatches ? 'YES' : 'NO'}
                </div>
              </div>
              <div className="rounded bg-[#0D162B] border border-slate-800 p-2.5">
                <div className="text-slate-400">Auth Identity / Status</div>
                <div className="text-white font-semibold">
                  {diagnosticResult.authIdentity} ({diagnosticResult.authIdentityType || 'N/A'}) · {diagnosticResult.accountStatus}
                </div>
              </div>
            </div>
            {diagnosticResult.canonicalAuthEmail && (
              <div className="text-[11px] text-slate-400 font-mono-tabular">
                Canonical Auth Alias: <span className="text-slate-200">{diagnosticResult.canonicalAuthEmail}</span>
                {diagnosticResult.contactEmail ? (
                  <>
                    {' '}· Contact Email: <span className="text-slate-200">{diagnosticResult.contactEmail}</span>
                  </>
                ) : null}
              </div>
            )}
            <div className="text-[11px] text-slate-300">{diagnosticResult.reason}</div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">Student ID</th>
                <th className="py-2.5 px-3">Name & Email</th>
                <th className="py-2.5 px-3">Account / Access</th>
                <th className="py-2.5 px-3">Health Status</th>
                <th className="py-2.5 px-3">Diagnostics</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {accounts.map((acc) => {
                const key = acc.id || acc.studentId;
                const isRepairing = repairingId === key;
                return (
                  <tr key={key} className="hover:bg-slate-900/40">
                    <td className="py-3 px-3 font-mono-tabular font-semibold text-teal-300">{acc.studentId}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-white">{acc.name}</div>
                      <div className="text-[11px] text-slate-400">{acc.email}</div>
                    </td>
                    <td className="py-3 px-3 font-mono-tabular text-[11px] text-slate-300">
                      {acc.accountStatus} / {acc.accessIdStatus}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${statusBadgeClass(
                          acc.status
                        )}`}
                      >
                        {acc.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[11px] text-slate-400">
                      {acc.issues.length === 0 ? (
                        <span className="text-emerald-400">All auth & profile invariants verified</span>
                      ) : (
                        <ul className="list-disc pl-4 space-y-0.5 text-amber-300">
                          {acc.issues.map((iss, i) => (
                            <li key={i}>{iss}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDiagnoseStudent(acc.studentId)}
                          disabled={diagnosingId === acc.studentId}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-teal-300 border border-slate-700 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {diagnosingId === acc.studentId ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Search className="w-3 h-3" />
                          )}
                          <span>Diagnose</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRepairAccount(acc)}
                          disabled={isRepairing}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            acc.status === 'REPAIR_REQUIRED'
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                          }`}
                        >
                          {isRepairing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wrench className="w-3 h-3" />}
                          <span>{acc.status === 'REPAIR_REQUIRED' ? 'Repair Account' : 'Re-Verify'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Internal Error Log (Sanitized, Admin-Only) */}
      {health && (
        <div className="bg-[#101B33] border border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Admin Internal Error Log (Sanitized · {health.recentInternalErrors.length})</span>
          </h3>
          {health.recentInternalErrors.length === 0 ? (
            <p className="text-xs text-slate-400">No internal runtime warnings or errors recorded since server startup.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {health.recentInternalErrors.map((errItem) => (
                <div
                  key={errItem.id}
                  className="rounded-lg bg-slate-950/70 border border-slate-800 p-3 text-[11px] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono-tabular text-amber-300">
                      [{errItem.severity}] {errItem.service}.{errItem.operation} · {errItem.errorCode} · Ref:{' '}
                      {errItem.requestId}
                    </div>
                    <div className="text-slate-300">{errItem.safeMessage}</div>
                  </div>
                  <div className="font-mono-tabular text-slate-500">
                    {new Date(errItem.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
