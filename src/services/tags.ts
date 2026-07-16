import { Preferences } from '@capacitor/preferences'

const KEY_TAGS = 'name_tags'

/** 등록된 태그 목록을 불러온다 (등록 순서 유지) */
export async function getTags(): Promise<string[]> {
  const { value } = await Preferences.get({ key: KEY_TAGS })
  if (!value) return []
  try {
    const list = JSON.parse(value)
    return Array.isArray(list) ? (list as string[]) : []
  } catch {
    return []
  }
}

/** 태그 목록을 저장한다 */
export async function saveTags(tags: string[]): Promise<void> {
  await Preferences.set({ key: KEY_TAGS, value: JSON.stringify(tags) })
}
