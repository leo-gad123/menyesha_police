import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageFeedback, LoadingState, EmptyState } from '@/components/PageFeedback';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { loadAuditLogs } from '@/lib/adminService';
import { errorMessage } from '@/lib/errors';
import type { AdminAuditLog } from '@/types';

export function AuditPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLogs(await loadAuditLogs());
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visible = logs.filter((log) =>
    `${log.action} ${log.entity} ${log.entity_id ?? ''} ${log.actor_email ?? ''}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );

  return (
    <div>
      <PageHeader title={t('audit')} description={t('auditDescription')} />
      <div className="toolbar">
        <Input className="max-w-sm" placeholder={t('search')} value={filter} onChange={(event) => setFilter(event.target.value)} />
        <button type="button" className="text-sm font-semibold text-blue-700" onClick={() => void load()}>{t('refresh')}</button>
      </div>
      {error ? <PageFeedback error={error} onRetry={() => void load()} /> : null}
      {loading && !logs.length ? <LoadingState /> : visible.length ? (
        <Card>
          <div className="data-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data-table">
              <thead><tr><th>{t('auditTime')}</th><th>{t('auditActor')}</th><th>{t('auditAction')}</th><th>{t('entity')}</th><th>{t('auditTarget')}</th><th>{t('changes')}</th></tr></thead>
              <tbody>{visible.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.created_at).toLocaleString()}</td>
                  <td>{log.actor_email ?? log.actor_id ?? 'System'}</td>
                  <td>{log.action}</td>
                  <td>{log.entity}</td>
                  <td>{log.entity_id ?? '—'}</td>
                  <td><details>
                    <summary className="cursor-pointer text-xs font-semibold text-blue-700">{t('view')}</summary>
                    <pre className="mt-2 max-w-[400px] overflow-auto rounded bg-slate-50 p-2 text-[10px]">
                      {JSON.stringify({ before: log.before_data, after: log.after_data }, null, 2)}
                    </pre>
                  </details></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      ) : <EmptyState />}
    </div>
  );
}
