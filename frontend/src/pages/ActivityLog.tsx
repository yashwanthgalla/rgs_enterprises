import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  RefreshCw,
  Search,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { adminUsersApi } from '../services/api';

function actionBadgeVariant(action: string) {
  const a = (action || '').toUpperCase();
  if (a === 'CREATE' || a === 'RESTORE') return 'active' as const;
  if (a === 'DELETE') return 'danger' as const;
  if (a === 'PAYMENT' || a === 'SEND_MAIL') return 'accent' as const;
  if (a === 'RESET_PASSWORD') return 'warning' as const;
  return 'pending' as const;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ActivityLog: React.FC = () => {
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [userFilter, setUserFilter] = useState('all');

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminUsersApi.getAll(),
  });

  const logsQuery = useQuery({
    queryKey: ['admin', 'activity-logs', userFilter, entityFilter, actionFilter, search],
    queryFn: () =>
      adminUsersApi.getActivityLogs({
        userId: userFilter !== 'all' ? userFilter : undefined,
        entityType: entityFilter !== 'all' ? entityFilter : undefined,
        action: actionFilter !== 'ALL' ? actionFilter : undefined,
        search: search.trim() || undefined,
        limit: 200,
      }),
    refetchInterval: 30000,
  });

  const logs = useMemo(() => logsQuery.data ?? [], [logsQuery.data]);
  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[36px] sm:text-[32px] sm:leading-[40px] font-light tracking-[-0.02em] text-text">
            Activity Log
          </h1>
          <p className="text-[14px] leading-[22px] text-muted mt-1">
            Audit feed of every change made across all user accounts. Viewing logs here does not merge their records into your dashboard.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="brand" icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}>
            Sai Babu P Only
          </Badge>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => logsQuery.refetch()}
            loading={logsQuery.isFetching}
            icon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      <Card className="p-5 lg:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, item, action..."
              className="pl-10"
            />
          </div>

          <Select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            aria-label="Filter by user"
          >
            <option value="all">All Users</option>
            {users.map((u) => (
              <option key={u.id} value={String(u.id)}>
                {u.fullName || u.username}
              </option>
            ))}
          </Select>

          <Select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            aria-label="Filter by module"
          >
            <option value="all">All Modules</option>
            <option value="hub">Hubs</option>
            <option value="invoice">Invoices</option>
            <option value="revenue">Total Revenue</option>
            <option value="rent">Rent</option>
            <option value="expense">Expenses / Bills</option>
            <option value="broadband">Wi-Fi / Broadband</option>
            <option value="employee">Staff</option>
            <option value="salary">Salaries</option>
            <option value="asset">Assets</option>
            <option value="mailing">Mailing</option>
            <option value="settings">Settings</option>
            <option value="profile">Profile</option>
            <option value="user">User Credentials</option>
          </Select>

          <Select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label="Filter by action"
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">Created</option>
            <option value="UPDATE">Updated</option>
            <option value="DELETE">Deleted</option>
            <option value="RESTORE">Restored</option>
            <option value="PAYMENT">Payment</option>
            <option value="SEND_MAIL">Sent Mail</option>
            <option value="RESET_PASSWORD">Password Reset</option>
          </Select>
        </div>
      </Card>

      <Card className="p-6 lg:p-7">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-pill bg-surface-sunken text-text flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[18px] leading-[26px] font-medium text-text">
                Recent Changes ({logs.length})
              </h2>
              <p className="text-[13px] leading-[18px] text-muted">
                Read-only audit trail across all accounts. Passwords and secrets are never recorded.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 divide-y divide-border/70">
          {logsQuery.isLoading ? (
            <div className="py-10 text-center text-[14px] text-muted">Loading activity logs...</div>
          ) : logsQuery.isError ? (
            <div className="py-10 text-center text-[14px] text-status-danger">
              Could not load activity logs. Please try refreshing.
            </div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center text-[14px] text-muted">
              No changes recorded matching these filters yet.
            </div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="py-4 flex flex-col md:flex-row md:items-start md:justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={actionBadgeVariant(entry.action)} size="sm">
                      {entry.action}
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      {entry.entityType}
                    </Badge>
                    <span className="text-[14px] font-medium text-text">
                      {entry.summary}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      {entry.actorName || entry.actorUsername || 'System'}
                      {entry.actorRole ? ` (${entry.actorRole})` : ''}
                    </span>
                    {entry.entityId && <span>ID: #{entry.entityId}</span>}
                  </div>
                </div>
                <div className="text-[12px] text-muted tabular-nums shrink-0 md:text-right">
                  {formatTimestamp(entry.createdAt)}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
};
