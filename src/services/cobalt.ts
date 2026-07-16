import { Capacitor, CapacitorHttp } from '@capacitor/core'
import type { CobaltConfig } from './config'
import type { TweetMedia, MediaVariant } from './twitter'

// cobalt API v10 응답 형태
interface CobaltPickerItem {
  type: 'photo' | 'video' | 'gif'
  url: string
  thumb?: string
}

interface CobaltResponse {
  status: 'tunnel' | 'redirect' | 'picker' | 'local-processing' | 'error'
  url?: string
  filename?: string
  picker?: CobaltPickerItem[]
  tunnel?: string[]
  error?: { code?: string; context?: unknown }
}

/** 파일명에서 확장자 추출 (없으면 mp4) */
function extFromName(name?: string): string {
  if (!name) return 'mp4'
  const m = name.match(/\.([a-z0-9]+)$/i)
  return m ? m[1].toLowerCase() : 'mp4'
}

/** 네이티브/웹 환경에 맞춰 cobalt API에 POST */
async function postCobalt(cfg: CobaltConfig, url: string): Promise<CobaltResponse> {
  const endpoint = `${cfg.instance}/`
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  if (cfg.apiKey) headers.Authorization = `Api-Key ${cfg.apiKey}`

  const body = { url, videoQuality: 'max', filenameStyle: 'basic' }

  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.post({ url: endpoint, headers, data: body })
    const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    return data as CobaltResponse
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  return (await res.json()) as CobaltResponse
}

/**
 * cobalt 백엔드를 통해 미디어를 추출한다.
 * 로그인 없이 민감/연령제한 콘텐츠까지 지원 (인스턴스 정책에 따름).
 */
export async function fetchViaCobalt(cfg: CobaltConfig, input: string): Promise<TweetMedia> {
  let data: CobaltResponse
  try {
    data = await postCobalt(cfg, input.trim())
  } catch {
    throw new Error('cobalt 인스턴스에 연결하지 못했습니다. 설정의 주소를 확인하세요.')
  }

  if (data.status === 'error') {
    const code = data.error?.code ?? 'unknown'
    throw new Error(`cobalt 오류: ${code}`)
  }

  const variants: MediaVariant[] = []

  if (data.status === 'picker' && data.picker) {
    for (const item of data.picker) {
      variants.push({
        type: item.type === 'photo' ? 'photo' : item.type === 'gif' ? 'gif' : 'video',
        url: item.url,
        quality: item.type === 'photo' ? '원본' : '최고 화질',
        thumbnail: item.thumb,
        ext: item.type === 'photo' ? 'jpg' : 'mp4',
      })
    }
  } else if ((data.status === 'tunnel' || data.status === 'redirect') && data.url) {
    variants.push({
      type: 'video',
      url: data.url,
      quality: '최고 화질',
      ext: extFromName(data.filename),
    })
  } else if (data.status === 'local-processing' && data.tunnel?.length) {
    // 클라이언트 측 remux가 필요한 경우 — 트위터는 보통 단일 mp4라 첫 tunnel로 충분
    variants.push({
      type: 'video',
      url: data.tunnel[0],
      quality: '최고 화질',
      ext: extFromName(data.filename),
    })
  }

  if (variants.length === 0) {
    throw new Error('cobalt가 다운로드할 미디어를 찾지 못했습니다.')
  }

  return { tweetId: '', author: '', text: '', variants }
}
