import { Preferences } from '@capacitor/preferences'
import type { MediaVariant } from './twitter'

const KEY_HISTORY = 'download_history'
const MAX_ITEMS = 100

export interface HistoryItem {
  id: string
  /** 원본 트윗 URL (사용자가 입력한 주소) */
  sourceUrl: string
  /** 실제 미디어 직접 URL (다시 받기용) */
  mediaUrl: string
  thumbnail?: string
  type: MediaVariant['type']
  quality: string
  /** 사용자가 지정한 다운로드 이름 (확장자 제외) */
  name?: string
  ext: string
  author?: string
  /** 저장 시각 (epoch ms) */
  savedAt: number
}

export async function getHistory(): Promise<HistoryItem[]> {
  const { value } = await Preferences.get({ key: KEY_HISTORY })
  if (!value) return []
  try {
    const list = JSON.parse(value) as HistoryItem[]
    // 최근순 정렬 보장
    return list.sort((a, b) => b.savedAt - a.savedAt)
  } catch {
    return []
  }
}

export async function addHistoryItem(
  item: Omit<HistoryItem, 'id' | 'savedAt'>,
): Promise<void> {
  const list = await getHistory()
  const entry: HistoryItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: Date.now(),
  }
  // 같은 미디어 URL이 이미 있으면 제거 후 맨 앞에 추가 (중복 방지 + 최신화)
  const deduped = list.filter((i) => i.mediaUrl !== entry.mediaUrl)
  const next = [entry, ...deduped].slice(0, MAX_ITEMS)
  await Preferences.set({ key: KEY_HISTORY, value: JSON.stringify(next) })
}

export async function removeHistoryItem(id: string): Promise<void> {
  const list = await getHistory()
  const next = list.filter((i) => i.id !== id)
  await Preferences.set({ key: KEY_HISTORY, value: JSON.stringify(next) })
}

export async function clearHistory(): Promise<void> {
  await Preferences.remove({ key: KEY_HISTORY })
}
