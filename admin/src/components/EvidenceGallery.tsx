import { ExternalLink, FileText, Image as ImageIcon, Video as VideoIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { AdminReportPhoto } from '@/types';

type EvidenceKind = 'photo' | 'video' | 'document';

function getEvidenceKind(photo: AdminReportPhoto): EvidenceKind {
  const mimeType = photo.mime_type.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  const extension = photo.file_name.split('.').pop()?.toLowerCase() ?? '';

  if (mimeType.startsWith('image/') || ['avif', 'bmp', 'gif', 'heic', 'heif', 'jpeg', 'jpg', 'png', 'tif', 'tiff', 'webp'].includes(extension)) {
    return 'photo';
  }
  if (mimeType.startsWith('video/') || ['3gp', '3g2', 'm4v', 'mov', 'mp4', 'webm'].includes(extension)) {
    return 'video';
  }
  return 'document';
}

function EvidenceCard({ photo }: { photo: AdminReportPhoto }) {
  const { t } = useTranslation();
  const [previewFailed, setPreviewFailed] = useState(false);
  const kind = getEvidenceKind(photo);
  const Icon = kind === 'photo' ? ImageIcon : kind === 'video' ? VideoIcon : FileText;
  const fileName = photo.file_name.trim() || t('evidence');

  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-video overflow-hidden bg-slate-100">
        {kind === 'photo' && !previewFailed ? (
          <a href={photo.signed_url} target="_blank" rel="noreferrer" aria-label={`${t('view')} ${fileName}`}>
            <img
              className="h-full w-full object-cover"
              src={photo.signed_url}
              alt={fileName}
              loading="lazy"
              onError={() => setPreviewFailed(true)}
            />
          </a>
        ) : kind === 'video' && !previewFailed ? (
          <video
            className="h-full w-full object-contain"
            src={photo.signed_url}
            controls
            playsInline
            preload="metadata"
            aria-label={fileName}
            onError={() => setPreviewFailed(true)}
          >
            {t('previewUnavailable')}
          </video>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-slate-500">
            <Icon aria-hidden="true" size={32} strokeWidth={1.6} />
            <span className="text-xs">{previewFailed ? t('previewUnavailable') : t(kind)}</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-slate-950/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
          {t(kind)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 p-3">
        <p className="min-w-0 truncate text-xs font-medium text-slate-700" title={fileName}>{fileName}</p>
        <a
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900"
          href={photo.signed_url}
          target="_blank"
          rel="noreferrer"
        >
          {t('view')}
          <ExternalLink aria-hidden="true" size={13} />
        </a>
      </div>
    </article>
  );
}

export function EvidenceGallery({ photos }: { photos: AdminReportPhoto[] }) {
  const { t } = useTranslation();

  if (!photos.length) return null;

  return (
    <section className="mt-4" aria-label={t('evidence')}>
      <h3 className="field-label">{t('evidence')}</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo) => <EvidenceCard key={photo.id} photo={photo} />)}
      </div>
    </section>
  );
}
