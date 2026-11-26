import { useRef } from 'react'
import { useI18n } from '../i18n'

interface ImportExportProps {
  canExportPlan: boolean
  message: { text: string; kind: 'info' | 'error' } | null
  onCopyLink: () => void
  onImport: (file: File) => void
  onExportWeddingJson: () => void
  onExportWeddingCol: () => void
  onExportPlan: () => void
}

export function ImportExport(props: ImportExportProps) {
  const { t } = useI18n()
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <section className="controls__share">
      <h2>{t('share.title')}</h2>
      <button type="button" className="wide primary" onClick={props.onCopyLink}>
        {t('share.copyLink')}
      </button>
      <h2 className="subhead">{t('io.title')}</h2>
      <div className="buttons">
        <button type="button" onClick={() => fileInput.current?.click()}>
          {t('io.import')}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.col,.txt,application/json,text/plain"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) props.onImport(file)
            e.target.value = ''
          }}
        />
        <button type="button" onClick={props.onExportWeddingJson}>
          {t('io.weddingJson')}
        </button>
        <button type="button" onClick={props.onExportWeddingCol}>
          {t('io.weddingCol')}
        </button>
        <button type="button" onClick={props.onExportPlan} disabled={!props.canExportPlan}>
          {t('io.seatingPlanJson')}
        </button>
      </div>
      <p className="note">{t('io.formats')}</p>
      {props.message && (
        <p className={props.message.kind === 'error' ? 'error' : 'note note--info'} role="status">
          {props.message.text}
        </p>
      )}
    </section>
  )
}
