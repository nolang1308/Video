import { useEffect, useState } from 'react'
import {
  getHistory,
  removeHistoryItem,
  clearHistory,
  type HistoryItem,
} from '../../services/history'
import { downloadMedia } from '../../services/download'
import ConfirmModal from '../ConfirmModal/ConfirmModal'
import VideoThumb from '../VideoThumb/VideoThumb'
import './History.scss'

// 삭제 확인 대상: 단일 항목(id) 또는 전체
type PendingDelete = { kind: 'one'; id: string } | { kind: 'all' } | null

function typeLabel(t: HistoryItem['type']): string {
  if (t === 'photo') return '이미지'
  if (t === 'gif') return 'GIF'
  return '영상'
}

function formatDate(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function History() {
  const [items, setItems] = useState<HistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState<PendingDelete>(null)

  async function load() {
    setLoading(true)
    setItems(await getHistory())
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function handleRedownload(item: HistoryItem) {
    if (busy) return
    setBusy(item.id)
    setStatus('')
    try {
      const filename = `${item.name ?? item.id}.${item.ext}`
      const msg = await downloadMedia(item.mediaUrl, filename, item.type)
      setStatus(msg)
    } catch {
      setStatus('다시 받기에 실패했습니다. 원본 링크가 만료됐을 수 있어요.')
    } finally {
      setBusy(null)
    }
  }

  async function handleConfirmDelete() {
    if (!pending) return
    if (pending.kind === 'all') {
      await clearHistory()
      setItems([])
    } else {
      await removeHistoryItem(pending.id)
      setItems((prev) => prev.filter((i) => i.id !== pending.id))
    }
    setPending(null)
  }

  return (
    <main className="history">
      <header className="history__header">
        <h1 className="history__title">다운로드 기록</h1>
        {items.length > 0 && (
          <button
            className="history__clear"
            type="button"
            onClick={() => setPending({ kind: 'all' })}
          >
            전체 삭제
          </button>
        )}
      </header>

      {status && <p className="history__status">{status}</p>}

      {loading ? (
        <p className="history__empty">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="history__empty">아직 다운로드한 항목이 없어요.</p>
      ) : (
        <ul className="history__list">
          {items.map((item) => (
            <li className="hitem" key={item.id}>
              {item.thumbnail ? (
                <img className="hitem__thumb" src={item.thumbnail} alt="" loading="lazy" />
              ) : item.type !== 'photo' ? (
                <VideoThumb className="hitem__thumb" src={item.mediaUrl} />
              ) : (
                <div className="hitem__thumb hitem__thumb--empty">{typeLabel(item.type)}</div>
              )}

              <div className="hitem__info">
                <span className="hitem__top">
                  {/*<span className="hitem__type">{typeLabel(item.type)}</span>*/}
                  <span className="hitem__quality">{item.name}</span>
                </span>
                <a
                  className="hitem__url"
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.sourceUrl}
                </a>
                <span className="hitem__date">{formatDate(item.savedAt)}</span>
              </div>

              <div className="hitem__actions">
                <button
                  className="hitem__download"
                  type="button"
                  onClick={() => handleRedownload(item)}
                  disabled={busy === item.id}
                >
                  {busy === item.id ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      받는 중
                    </>
                  ) : (
                    '다운로드'
                  )}
                </button>
                <button
                  className="hitem__remove"
                  type="button"
                  onClick={() => setPending({ kind: 'one', id: item.id })}
                  aria-label="삭제"
                >
                  삭제
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={pending !== null}
        title="삭제 확인"
        message={
          pending?.kind === 'all'
            ? '다운로드 기록을 전체 삭제할까요? 정말 삭제하시겠습니까?'
            : '이 항목을 삭제할까요? 정말 삭제하시겠습니까?'
        }
        confirmLabel="삭제"
        cancelLabel="취소"
        onConfirm={handleConfirmDelete}
        onCancel={() => setPending(null)}
      />
    </main>
  )
}

export default History
