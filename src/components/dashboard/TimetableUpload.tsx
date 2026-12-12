import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Expand, ImageUp, Info, RefreshCw, Trash2, TriangleAlert } from 'lucide-react'
import { Button, Card, CardHeader, Modal, cx } from '../ui'

const ACCEPT = ['image/jpeg', 'image/png']
const ACCEPT_EXT = /\.(jpe?g|png)$/i
const MAX_MB = 10

interface Uploaded {
  url: string
  name: string
  size: number
  at: Date
}

export function TimetableUpload() {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<Uploaded | null>(null)
  const [drag, setDrag] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState(false)

  useEffect(() => () => void (file && URL.revokeObjectURL(file.url)), [file])

  const accept = (f: File | undefined) => {
    if (!f) return
    if (!ACCEPT.includes(f.type) && !ACCEPT_EXT.test(f.name)) {
      setError('Unsupported format. Upload a JPG, JPEG or PNG image.')
      return
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`File is larger than ${MAX_MB} MB.`)
      return
    }
    setError(null)
    setFile({ url: URL.createObjectURL(f), name: f.name, size: f.size, at: new Date() })
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    accept(e.dataTransfer.files[0])
  }

  const pick = () => input.current?.click()

  return (
    <Card className="p-5">
      <CardHeader
        icon={<ImageUp className="size-[18px]" />}
        title="Timetable Image"
        subtitle="Upload a photo of the official weekly timetable for quick reference."
        action={
          file && (
            <div className="hidden gap-2 sm:flex">
              <Button size="sm" onClick={pick}>
                <RefreshCw className="size-3.5" /> Replace
              </Button>
            </div>
          )
        }
      />
      <input
        ref={input}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="sr-only"
        onChange={(e) => {
          accept(e.target.files?.[0])
          e.target.value = ''
        }}
      />

      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={cx(
            'mt-4 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors sm:flex-row sm:justify-between sm:text-left',
            drag ? 'border-fg bg-raised' : 'border-line bg-card-2',
          )}
        >
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <span className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-field">
              <ImageUp className="size-5 text-fg" />
            </span>
            <div>
              <div className="text-sm font-medium text-fg">Drag and drop your timetable image here</div>
              <div className="mt-0.5 text-xs text-fg-3">Supported formats: JPG, JPEG, PNG · up to {MAX_MB} MB</div>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={pick}>
            Upload image
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-4 rounded-xl border border-line-2 bg-card-2 p-3 sm:flex-row sm:items-center">
          <button
            onClick={() => setView(true)}
            className="group relative h-24 w-full shrink-0 overflow-hidden rounded-lg border border-line sm:w-40"
            aria-label="View timetable image"
          >
            <img src={file.url} alt="Uploaded timetable" className="size-full object-cover grayscale" />
            <span className="absolute inset-0 flex items-center justify-center bg-ink/50 opacity-0 transition-opacity group-hover:opacity-100">
              <Expand className="size-5 text-fg" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-fg">{file.name}</div>
            <div className="mt-0.5 text-xs text-fg-3 tabular">
              {(file.size / 1024 / 1024).toFixed(2)} MB · Uploaded{' '}
              {file.at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setView(true)}>
                <Expand className="size-3.5" /> Preview
              </Button>
              <Button size="sm" onClick={pick} className="sm:hidden">
                <RefreshCw className="size-3.5" /> Replace
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setFile(null)}>
                <Trash2 className="size-3.5" /> Remove
              </Button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 flex items-center gap-2 text-xs text-fg">
          <TriangleAlert className="size-3.5" /> {error}
        </p>
      )}
      <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-fg-4">
        <Info className="mt-px size-3.5 shrink-0" />
        The image is shown as a preview only. Reading the timetable automatically from the image is planned for a
        later release; the schedule below is entered manually.
      </p>

      <Modal open={view && !!file} onClose={() => setView(false)} title={file?.name ?? 'Timetable'} wide>
        {file && <img src={file.url} alt="Uploaded timetable" className="w-full rounded-lg border border-line grayscale" />}
      </Modal>
    </Card>
  )
}
