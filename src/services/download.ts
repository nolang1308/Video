import { Capacitor } from '@capacitor/core'
import { Media } from '@capacitor-community/media'
import type { MediaVariant } from './twitter'

// 갤러리에 저장될 앨범 이름 (Android에서는 앨범 지정이 필수)
const ALBUM_NAME = 'Video'
let cachedAlbumId: string | null = null

/** "Video" 앨범을 찾거나 새로 만들고 그 식별자를 반환 (Android용) */
async function ensureAlbumId(): Promise<string | undefined> {
  if (cachedAlbumId) return cachedAlbumId

  const { albums } = await Media.getAlbums()
  let album = albums.find((a) => a.name === ALBUM_NAME)

  if (!album) {
    await Media.createAlbum({ name: ALBUM_NAME })
    const refreshed = await Media.getAlbums()
    album = refreshed.albums.find((a) => a.name === ALBUM_NAME)
  }

  cachedAlbumId = album?.identifier ?? null
  return cachedAlbumId ?? undefined
}

/**
 * 미디어를 저장한다.
 * - 네이티브: 기기 갤러리(사진 앱)에 바로 저장
 * - 웹: 새 탭으로 열어 브라우저 기본 다운로드 사용
 */
export async function downloadMedia(
  url: string,
  filename: string,
  type: MediaVariant['type'],
): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    window.open(url, '_blank')
    return '브라우저에서 다운로드를 시작했습니다.'
  }

  const isAndroid = Capacitor.getPlatform() === 'android'
  // Android는 fileName에 확장자를 빼야 함
  const fileName = filename.replace(/\.[^.]+$/, '')
  const albumIdentifier = isAndroid ? await ensureAlbumId() : undefined

  if (type === 'photo') {
    await Media.savePhoto({ path: url, albumIdentifier, fileName })
    return '사진을 갤러리에 저장했습니다.'
  }

  // video, gif 모두 mp4 → 영상으로 저장
  await Media.saveVideo({ path: url, albumIdentifier, fileName })
  return '영상을 갤러리에 저장했습니다.'
}
