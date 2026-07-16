import { Preferences } from '@capacitor/preferences'

const KEY_INSTANCE = 'cobalt_instance'
const KEY_APIKEY = 'cobalt_api_key'

// 기본 cobalt 인스턴스 — Render에 배포한 클라우드 주소.
// 설치만 하면 어디서나 동작하도록 기본값으로 박아 둔다.
// (배포 후 실제 https://<서비스이름>.onrender.com 으로 교체)
const DEFAULT_INSTANCE = 'https://dotorydownloader.onrender.com'

// 이 앱은 개인용이라 내 cobalt API 키를 기본값으로 고정한다.
// 설정 화면에서 직접 저장하기 전까지 이 키를 자동으로 사용한다.
const DEFAULT_API_KEY = 'b884351c-0127-45d8-a6e7-f5c50740d654'

export interface CobaltConfig {
  /** cobalt 인스턴스 base URL (예: https://my-cobalt.example.com). 비어 있으면 미설정 */
  instance: string
  /** 인스턴스가 인증을 요구할 때 사용하는 API 키 (선택) */
  apiKey: string
}

export async function getConfig(): Promise<CobaltConfig> {
  const [instance, apiKey] = await Promise.all([
    Preferences.get({ key: KEY_INSTANCE }),
    Preferences.get({ key: KEY_APIKEY }),
  ])
  // 한 번도 저장한 적 없으면(null) 기본값을 사용. 빈 문자열로 저장하면 의도적으로 비활성화.
  const stored = instance.value
  const storedKey = apiKey.value
  return {
    instance: (stored === null ? DEFAULT_INSTANCE : stored).trim(),
    apiKey: (storedKey === null ? DEFAULT_API_KEY : storedKey).trim(),
  }
}

export async function saveConfig(config: CobaltConfig): Promise<void> {
  // 끝 슬래시 제거해 일관된 형태로 저장
  const instance = config.instance.trim().replace(/\/+$/, '')
  await Promise.all([
    Preferences.set({ key: KEY_INSTANCE, value: instance }),
    Preferences.set({ key: KEY_APIKEY, value: config.apiKey.trim() }),
  ])
}
