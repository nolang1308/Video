import { Capacitor, CapacitorHttp } from '@capacitor/core'

// 트윗에서 추출한 미디어 한 개(영상 화질 1종 또는 이미지 1장)
export interface MediaVariant {
  type: 'video' | 'photo' | 'gif'
  url: string
  /** 영상이면 "1280x720" 같은 해상도, 이미지면 "image" */
  quality: string
  bitrate?: number
  thumbnail?: string
  ext: string
}

export interface TweetMedia {
  tweetId: string
  author: string
  text: string
  variants: MediaVariant[]
}

/**
 * 다양한 형태의 트윗/X URL에서 숫자 트윗 ID를 추출한다.
 * 지원: twitter.com, x.com, mobile.twitter.com, 끝의 쿼리/슬래시 무시
 */
export function extractTweetId(input: string): string | null {
  const trimmed = input.trim()
  // 순수 숫자만 입력한 경우
  if (/^\d+$/.test(trimmed)) return trimmed
  const match = trimmed.match(/(?:twitter\.com|x\.com)\/[^/]+\/status(?:es)?\/(\d+)/i)
  return match ? match[1] : null
}

/**
 * syndication(임베드) API용 토큰 생성.
 * 트윗 ID로부터 결정되는 값으로, 별도 인증이 필요 없다.
 */
function syndicationToken(id: string): string {
  const n = (Number(id) / 1e15) * Math.PI
  return n.toString(36).replace(/(0+|\.)/g, '')
}

interface SyndicationVideoVariant {
  bitrate?: number
  content_type: string
  url: string
}

interface SyndicationMediaDetail {
  type: 'photo' | 'video' | 'animated_gif'
  media_url_https: string
  video_info?: {
    variants: SyndicationVideoVariant[]
  }
}

interface SyndicationResponse {
  __typename?: string
  text?: string
  user?: { screen_name?: string; name?: string }
  mediaDetails?: SyndicationMediaDetail[]
  photos?: { url: string }[]
}

/** 영상 variant URL에서 해상도(예: 720x1280) 추출 */
function resolutionFromUrl(url: string): string | null {
  const m = url.match(/\/(\d+x\d+)\//)
  return m ? m[1] : null
}

/** 네이티브/웹 환경에 맞춰 syndication API JSON을 가져온다. */
async function fetchSyndication(id: string): Promise<SyndicationResponse> {
  const token = syndicationToken(id)
  const query = `id=${id}&token=${token}&lang=en`

  if (Capacitor.isNativePlatform()) {
    // 네이티브: CapacitorHttp가 CORS 없이 직접 호출
    const res = await CapacitorHttp.get({
      url: `https://cdn.syndication.twimg.com/tweet-result?${query}`,
      headers: { Accept: 'application/json' },
    })
    if (res.status !== 200) throw new Error(`API 오류 (status ${res.status})`)
    return typeof res.data === 'string' ? JSON.parse(res.data) : res.data
  }

  // 웹(dev): vite 프록시 경유
  const res = await fetch(`/syndication/tweet-result?${query}`, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`API 오류 (status ${res.status})`)
  return res.json()
}

export interface VxData {
  /** 영상 포스터(썸네일) 이미지 URL */
  thumbnail: string | null
  /** 작성자 표시 이름 */
  author: string | null
  /** 트윗 본문 */
  text: string | null
}

/**
 * vxtwitter API로 트윗 정보(포스터 썸네일 + 작성자 이름 + 본문)를 얻는다.
 * syndication이 막히는 민감/연령제한/비공개 트윗도 지원한다. 실패 시 null.
 */
export async function fetchVxData(tweetId: string): Promise<VxData | null> {
  const url = `https://api.vxtwitter.com/i/status/${tweetId}`
  try {
    let data: {
      media_extended?: { thumbnail_url?: string }[]
      user_name?: string
      text?: string
    }
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.get({ url, headers: { Accept: 'application/json' } })
      data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    } else {
      const res = await fetch(url, { headers: { Accept: 'application/json' } })
      data = await res.json()
    }
    return {
      thumbnail: data.media_extended?.find((m) => m.thumbnail_url)?.thumbnail_url ?? null,
      author: data.user_name ?? null,
      text: data.text ?? null,
    }
  } catch {
    return null
  }
}

/**
 * 트윗 URL/ID를 받아 다운로드 가능한 미디어 목록을 반환한다.
 */
export async function fetchTweetMedia(input: string): Promise<TweetMedia> {
  const tweetId = extractTweetId(input)
  if (!tweetId) {
    throw new Error('유효한 트윗 URL이 아닙니다. 예: https://x.com/사용자/status/123…')
  }

  const data = await fetchSyndication(tweetId)

  if (!data || data.__typename === 'TweetTombstone') {
    throw new Error('트윗을 찾을 수 없습니다. 비공개/삭제되었거나 로그인이 필요한 트윗일 수 있어요.')
  }

  const variants: MediaVariant[] = []
  const details = data.mediaDetails ?? []

  for (const media of details) {
    if (media.video_info?.variants) {
      const isGif = media.type === 'animated_gif'
      // mp4만, 비트레이트 높은 순으로 정렬
      const mp4s = media.video_info.variants
        .filter((v) => v.content_type === 'video/mp4')
        .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))

      for (const v of mp4s) {
        variants.push({
          type: isGif ? 'gif' : 'video',
          url: v.url,
          quality: resolutionFromUrl(v.url) ?? `${Math.round((v.bitrate ?? 0) / 1000)} kbps`,
          bitrate: v.bitrate,
          thumbnail: media.media_url_https,
          ext: 'mp4',
        })
      }
    } else if (media.type === 'photo') {
      variants.push({
        type: 'photo',
        url: `${media.media_url_https}?name=orig`,
        quality: '원본',
        thumbnail: media.media_url_https,
        ext: media.media_url_https.endsWith('.png') ? 'png' : 'jpg',
      })
    }
  }

  if (variants.length === 0) {
    throw new Error('이 트윗에는 다운로드할 수 있는 미디어가 없습니다.')
  }

  return {
    tweetId,
    author: data.user?.name ?? (data.user?.screen_name ? `@${data.user.screen_name}` : ''),
    text: data.text ?? '',
    variants,
  }
}
