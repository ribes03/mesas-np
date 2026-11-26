import { useRef } from 'react'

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
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <section>
      <h2>Share</h2>
      <button type="button" className="wide primary" onClick={props.onCopyLink}>
        Copy link
      </button>
      <h2 className="subhead">Import / Export</h2>
      <div className="buttons">
        <button type="button" onClick={() => fileInput.current?.click()}>
          Import wedding…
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
          Wedding .json
        </button>
        <button type="button" onClick={props.onExportWeddingCol}>
          Wedding .col
        </button>
        <button type="button" onClick={props.onExportPlan} disabled={!props.canExportPlan}>
          Seating plan .json
        </button>
      </div>
      <p className="note">Weddings: JSON or DIMACS .col (the standard graph colouring format).</p>
      {props.message && (
        <p className={props.message.kind === 'error' ? 'error' : 'note note--info'} role="status">
          {props.message.text}
        </p>
      )}
    </section>
  )
}
