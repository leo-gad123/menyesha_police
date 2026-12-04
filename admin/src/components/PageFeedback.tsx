import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

export function PageFeedback({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="form-message form-error" role="alert">
      <div>{error}</div>
      <Button className="mt-3" variant="secondary" size="sm" onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  );
}

export function LoadingState() {
  const { t } = useTranslation();
  return <div className="empty-state" role="status">{t('loading')}</div>;
}

export function EmptyState() {
  const { t } = useTranslation();
  return <div className="empty-state">{t('noResults')}</div>;
}
