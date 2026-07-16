import { useEffect, useState } from 'react'
import {
  getViewed,
  removeViewedItem,
  clearViewed,
  type ViewedItem,
} from '../../services/viewed'
import ConfirmModal from '../ConfirmModal/ConfirmModal'
import VideoThumb from '../VideoThumb/VideoThumb'
import './More.scss'

type PendingDelete = { kind: 'one'; id: string } | { kind: 'all' } | null

function typeLabel(t: ViewedItem['type']): string {
  if (t === 'photo') return '이미지'
  if (t === 'gif') return 'GIF'
  return '영상'
}

function formatDate(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface MoreProps {
  /** 항목 탭 시 그 URL로 다시 불러오기 (다운로드 탭으로 전환) */
  onReload: (url: string) => void
}

function More({ onReload }: MoreProps) {
  const [items, setItems] = useState<ViewedItem[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<PendingDelete>(null)

  useEffect(() => {
    getViewed().then((v) => {
      setItems(v)
      setLoading(false)
    })
  }, [])

  async function handleConfirmDelete() {
    if (!pending) return
    if (pending.kind === 'all') {
      await clearViewed()
      setItems([])
    } else {
      await removeViewedItem(pending.id)
      setItems((prev) => prev.filter((i) => i.id !== pending.id))
    }
    setPending(null)
  }

  return (
    <main className="viewed">
      <header className="viewed__header">
        <h1 className="viewed__title">불러온 기록</h1>
        {items.length > 0 && (
          <button
            className="viewed__clear"
            type="button"
            onClick={() => setPending({ kind: 'all' })}
          >
            전체 삭제
          </button>
        )}
      </header>

      {loading ? (
        <p className="viewed__empty">불러오는 중…</p>
      ) : items.length === 0 ? (
        <p className="viewed__empty">아직 불러온 동영상이 없어요.</p>
      ) : (
        <ul className="viewed__list">
          {items.map((item) => (
            <li
              className="vitem"
              key={item.id}
              onClick={() => onReload(item.sourceUrl)}
              role="button"
              tabIndex={0}
            >
              {item.thumbnail ? (
                <img className="vitem__thumb" src={item.thumbnail} alt="" loading="lazy" />
              ) : item.type !== 'photo' ? (
                <VideoThumb className="vitem__thumb" src={item.mediaUrl} />
              ) : (
                <div className="vitem__thumb vitem__thumb--empty">{typeLabel(item.type)}</div>
              )}

              <div className="vitem__info">
                {item.author && <span className="vitem__author">{item.author}</span>}
                {item.text && <span className="vitem__text">{item.text}</span>}
                <span className="vitem__url">{item.sourceUrl}</span>
                <span className="vitem__date">{formatDate(item.savedAt)}</span>
              </div>

              <button
                className="vitem__remove"
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setPending({ kind: 'one', id: item.id })
                }}
                aria-label="삭제"
              >
                삭제
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={pending !== null}
        title="삭제 확인"
        message={
          pending?.kind === 'all'
            ? '불러온 기록을 전체 삭제할까요? 정말 삭제하시겠습니까?'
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

export default More
