import { useCallback, useEffect, useState } from 'react';
import { Flag, Shield, Trash2, Users } from 'lucide-react';
import { fetchJsonSafe } from '../../lib/safeFetch';

interface SocialModerationOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    bannedUsers: number;
    totalPosts: number;
    totalStories: number;
    totalGroups: number;
    totalPages: number;
    totalListings: number;
    openReports: number;
  };
  users: Array<{
    id: string;
    username: string;
    displayName: string;
    email: string;
    role: string;
    accountStatus: string;
    isVerified: boolean;
    postsCount: number;
    friendsCount: number;
    createdAt: string;
  }>;
  reports: Array<{
    id: string;
    reporterName: string;
    targetType: string;
    targetId: string;
    reason: string;
    details: string;
    status: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    actorRole: string;
    createdAt: string;
  }>;
}

export function AdminSocialModerationPanel({ token }: { token: string }) {
  const [data, setData] = useState<SocialModerationOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'reports' | 'users' | 'audit'>('reports');

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { res, data: payload } = await fetchJsonSafe<SocialModerationOverview & { error?: string }>(
      '/api/admin/social/overview',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) {
      setError(payload.error || 'Could not load social moderation overview.');
    } else {
      setData(payload);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const updateUser = async (
    id: string,
    updates: { role?: string; accountStatus?: string; isVerified?: boolean },
  ) => {
    await fetchJsonSafe(`/api/admin/social/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(updates),
    });
    load();
  };

  const reviewReport = async (id: string, status: string, removeTarget = false) => {
    await fetchJsonSafe(`/api/admin/social/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status, removeTarget }),
    });
    load();
  };

  if (loading) {
    return <p className="text-sm text-white/55 py-6">Loading VYBZ Social moderation...</p>;
  }
  if (error || !data) {
    return <p className="text-sm text-[#ffb4c2] py-4">{error || 'No moderation data available.'}</p>;
  }

  return (
    <section className="bg-[#0b0d0f] border border-white/12 rounded-2xl p-5 space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <Shield className="w-5 h-5 text-[#25F4EE]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">VYBZ Social Moderation & RBAC</h2>
            <p className="text-xs text-white/55">Manage social accounts, roles, safety reports, and audit logs</p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white hover:bg-white/15"
        >
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { label: 'Users', value: data.stats.totalUsers },
          { label: 'Posts', value: data.stats.totalPosts },
          { label: 'Groups', value: data.stats.totalGroups },
          { label: 'Pages', value: data.stats.totalPages },
          { label: 'Open Reports', value: data.stats.openReports },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-black border border-white/10 rounded-xl p-3">
            <p className="text-[11px] font-mono text-white/50">{kpi.label}</p>
            <p className="font-display text-xl font-bold text-white tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        {(
          [
            ['reports', `Reports (${data.stats.openReports})`],
            ['users', `Users (${data.users.length})`],
            ['audit', `Audit Logs (${data.auditLogs.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubTab(k)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
              subTab === k ? 'bg-[#25F4EE] text-black' : 'bg-white/5 text-white/75'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'reports' ? (
        data.reports.length === 0 ? (
          <p className="text-xs text-white/50 py-4 flex items-center gap-2">
            <Flag className="w-4 h-4" /> No safety reports submitted yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {data.reports.map((r) => (
              <div key={r.id} className="bg-black border border-white/10 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-[#25F4EE]">
                    {r.targetType} · {r.status} · Reported by {r.reporterName}
                  </p>
                  <p className="text-sm font-semibold text-white">{r.reason}</p>
                  {r.details && <p className="text-xs text-white/60 mt-0.5">{r.details}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => reviewReport(r.id, 'actioned', true)}
                    className="px-3 py-1.5 rounded-lg bg-[#FE2C55] text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove Content
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewReport(r.id, 'dismissed', false)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 text-white text-xs"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : subTab === 'users' ? (
        data.users.length === 0 ? (
          <p className="text-xs text-white/50 py-4 flex items-center gap-2">
            <Users className="w-4 h-4" /> No social users registered yet.
          </p>
        ) : (
          <div className="space-y-2">
            {data.users.map((u) => (
              <div key={u.id} className="bg-black border border-white/10 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {u.displayName}{' '}
                    <span className="font-mono text-xs text-white/50">@{u.username}</span>
                  </p>
                  <p className="text-xs text-white/50 font-mono truncate">
                    {u.email} · {u.postsCount} posts · {u.friendsCount} friends
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={u.role}
                    onChange={(e) => updateUser(u.id, { role: e.target.value })}
                    className="bg-[#0b0d0f] border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    <option value="user">user</option>
                    <option value="creator">creator</option>
                    <option value="verified_artist">verified_artist</option>
                    <option value="support">support</option>
                    <option value="moderator">moderator</option>
                    <option value="admin">admin</option>
                    <option value="super_admin">super_admin</option>
                  </select>
                  <select
                    value={u.accountStatus}
                    onChange={(e) => updateUser(u.id, { accountStatus: e.target.value })}
                    className="bg-[#0b0d0f] border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    <option value="active">active</option>
                    <option value="suspended">suspended</option>
                    <option value="banned">banned</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => updateUser(u.id, { isVerified: !u.isVerified })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      u.isVerified ? 'bg-[#25F4EE] text-black' : 'bg-white/10 text-white'
                    }`}
                  >
                    {u.isVerified ? 'Verified' : 'Verify'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto">
          {data.auditLogs.length === 0 ? (
            <p className="text-xs text-white/50 py-3">No moderation actions recorded yet.</p>
          ) : (
            data.auditLogs.map((l) => (
              <div key={l.id} className="bg-black border border-white/8 rounded-lg px-3 py-2 text-xs font-mono text-white/70 flex justify-between gap-2">
                <span>
                  {l.action} · {l.targetType} ({l.targetId})
                </span>
                <span className="text-white/40">{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
