import { Preferences } from '@capacitor/preferences'
import type { MediaVariant } from './twitter'

const KEY_VIEWED = 'viewed_history'
const MAX_ITEMS = 100

// 다운로드 여부와 무관하게, 동영상을 "불러온" 기록
export interface ViewedItem {
  id: string
  /** 사용자가 입력한 원본 트윗 URL */
  sourceUrl: string
  author?: string
  text?: string
  thumbnail?: string
  /** 대표(첫) 미디어 타입 */
  type: MediaVariant['type']
  /** 대표(첫) 미디어 직접 URL — 썸네일 미리보기용 */
  mediaUrl: string
  /** 불러온 시각 (epoch ms) */
  savedAt: number
}

export async function getViewed(): Promise<ViewedItem[]> {
  const { value } = await Preferences.get({ key: KEY_VIEWED })
  if (!value) return []
  try {
    const list = JSON.parse(value) as ViewedItem[]
    return list.sort((a, b) => b.savedAt - a.savedAt)
  } catch {
    return []
  }
}

export async function addViewedItem(item: Omit<ViewedItem, 'id' | 'savedAt'>): Promise<void> {
  const list = await getViewed()
  const entry: ViewedItem = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: Date.now(),
  }
  // 같은 트윗 URL이 이미 있으면 제거 후 맨 앞에 추가 (중복 방지 + 최신화)
  const deduped = list.filter((i) => i.sourceUrl !== entry.sourceUrl)
  const next = [entry, ...deduped].slice(0, MAX_ITEMS)
  await Preferences.set({ key: KEY_VIEWED, value: JSON.stringify(next) })
}

export async function removeViewedItem(id: string): Promise<void> {
  const list = await getViewed()
  await Preferences.set({ key: KEY_VIEWED, value: JSON.stringify(list.filter((i) => i.id !== id)) })
}

export async function clearViewed(): Promise<void> {
  await Preferences.remove({ key: KEY_VIEWED })
}
