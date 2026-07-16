import { getConfig } from './config'
import { fetchViaCobalt } from './cobalt'
import { fetchTweetMedia, fetchVxData, extractTweetId, type TweetMedia } from './twitter'

export type ExtractSource = 'cobalt' | 'syndication'

export interface ExtractResult {
  media: TweetMedia
  source: ExtractSource
}

/**
 * cobalt는 단일 영상(tunnel/redirect/local-processing) 응답에 썸네일을 주지 않는다.
 * 공개 트윗이면 임베드(syndication) API의 포스터 이미지(pbs.twimg URL)로 보강한다.
 * 막히는 경우(민감/비공개)는 화면에서 <video> 첫 프레임 미리보기로 표시하므로
 * (안드로이드 WebView의 canvas 캡처 제약을 피하려고) 여기서는 조용히 넘어간다.
 */
/** 영상 variant에 썸네일(포스터)을 채운다 (이미 있으면 유지) */
function applyThumb(media: TweetMedia, thumb?: string | null): void {
  if (!thumb) return
  for (const v of media.variants) if (v.type !== 'photo' && !v.thumbnail) v.thumbnail = thumb
}

/**
 * cobalt 응답에는 썸네일·작성자·본문이 없다.
 * 공개 트윗이면 syndication, 막히면(민감/비공개) vxtwitter로 보강한다.
 * (작성자/본문은 기본 파일 이름 "작성자-본문"을 만드는 데 쓰인다)
 */
async function enrichThumbnails(media: TweetMedia, input: string): Promise<void> {
  const hasThumb = media.variants.some((v) => v.thumbnail)
  if (hasThumb && media.author) return

  // 1) 공개 트윗: syndication (썸네일 + 작성자 + 본문)
  try {
    const fb = await fetchTweetMedia(input)
    if (!media.author) media.author = fb.author
    if (!media.text) media.text = fb.text
    applyThumb(media, fb.variants.find((v) => v.thumbnail)?.thumbnail)
    return
  } catch {
    // 민감/비공개 트윗 — 아래 vxtwitter로 폴백
  }

  // 2) 민감/연령제한/비공개 트윗: vxtwitter (썸네일 + 작성자 + 본문)
  const tweetId = extractTweetId(input)
  if (!tweetId) return
  const vx = await fetchVxData(tweetId)
  if (vx) {
    if (!media.author && vx.author) media.author = vx.author
    if (!media.text && vx.text) media.text = vx.text
    applyThumb(media, vx.thumbnail)
  }
}

/**
 * 미디어 추출 진입점.
 * - cobalt 인스턴스가 설정돼 있으면 우선 사용 (로그인 없이 민감 콘텐츠 지원)
 * - 미설정이거나 실패하면 syndication(임베드) 방식으로 폴백 (일반 공개 트윗)
 */
export async function extractMedia(input: string): Promise<ExtractResult> {
  const cfg = await getConfig()

  if (cfg.instance) {
    try {
      const media = await fetchViaCobalt(cfg, input)
      await enrichThumbnails(media, input)
      return { media, source: 'cobalt' }
    } catch (e) {
      // cobalt 실패 시 공개 트윗에 한해 폴백 시도
      try {
        const media = await fetchTweetMedia(input)
        return { media, source: 'syndication' }
      } catch {
        throw e // 원래 cobalt 오류를 노출
      }
    }
  }

  const media = await fetchTweetMedia(input)
  return { media, source: 'syndication' }
}
