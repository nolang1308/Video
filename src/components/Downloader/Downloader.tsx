import { useEffect, useRef, useState } from 'react'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { Capacitor } from '@capacitor/core'
import { Clipboard } from '@capacitor/clipboard'
import { type TweetMedia, type MediaVariant } from '../../services/twitter'
import { extractMedia, type ExtractSource } from '../../services/media'
import { getConfig, saveConfig } from '../../services/config'
import { downloadMedia } from '../../services/download'
import { addHistoryItem } from '../../services/history'
import { addViewedItem } from '../../services/viewed'
import { getTags, saveTags } from '../../services/tags'
import VideoThumb from '../VideoThumb/VideoThumb'
import './Downloader.scss'

interface DownloaderProps {
  /** 외부(불러온 기록)에서 다시 불러올 URL. 값이 들어오면 자동으로 불러온다. */
  reloadUrl: string | null
  /** reloadUrl을 처리했음을 부모에 알림 (다시 null로 초기화) */
  onReloadHandled: () => void
}

function Downloader({ reloadUrl, onReloadHandled }: DownloaderProps) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<TweetMedia | null>(null)
  const [source, setSource] = useState<ExtractSource | null>(null)
  const [status, setStatus] = useState('')
  const [downloading, setDownloading] = useState<string | null>(null)
  // 미디어별 편집 가능한 이름 (key = `${url}-${index}`)
  const [names, setNames] = useState<Record<string, string>>({})
  // 이름 앞에 붙이는 태그 (등록된 목록 + 입력값)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [showTagModal, setShowTagModal] = useState(false)
  // cold start 안내: 가져오기가 길어지면(서버 깨우는 중) 메시지 표시
  const [waking, setWaking] = useState(false)
  const wakeTimer = useRef<number | null>(null)

  // 파일명에 쓸 수 있게 정리 (URL·금지문자·줄바꿈 제거)
  function sanitizeNamePart(s: string): string {
    return s
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  // 기본 다운로드 이름: "작성자-본문" (없으면 트윗ID/twitter). 사용자가 수정하기 전 값.
  function defaultName(index: number): string {
    const author = sanitizeNamePart((result?.author ?? '').replace(/^@/, ''))
    const text = sanitizeNamePart(result?.text ?? '').slice(0, 40)
    const base = [author, text].filter(Boolean).join('-') || result?.tweetId || 'twitter'
    const multi = (result?.variants.length ?? 0) > 1
    return multi ? `${base}_${index + 1}` : base
  }

  // 설정(cobalt 인스턴스)
  const [showSettings, setShowSettings] = useState(false)
  const [instance, setInstance] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    getConfig().then((cfg) => {
      setInstance(cfg.instance)
      setApiKey(cfg.apiKey)
    })
    getTags().then(setTags)
  }, [])

  // 불러온 기록에서 "다시 불러오기" 요청이 오면 자동으로 가져온다
  useEffect(() => {
    if (reloadUrl) {
      handleFetch(reloadUrl)
      onReloadHandled()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadUrl])

  async function handleAddTag() {
    const tag = tagInput.trim()
    if (!tag || tags.includes(tag)) {
      setTagInput('')
      setShowTagModal(false)
      return
    }
    const next = [...tags, tag]
    setTags(next)
    setTagInput('')
    setShowTagModal(false)
    await saveTags(next)
  }

  function openTagModal() {
    setTagInput('')
    setShowTagModal(true)
  }

  async function handleRemoveTag(tag: string) {
    const next = tags.filter((t) => t !== tag)
    setTags(next)
    await saveTags(next)
  }

  // 태그 chip을 누르면 불러온 모든 미디어 이름 맨 앞에 "[태그] "를 붙인다
  function applyTag(tag: string) {
    if (!result) return
    setNames((m) => {
      const next = { ...m }
      result.variants.forEach((v, i) => {
        const key = `${v.url}-${i}`
        const current = m[key] ?? defaultName(i)
        next[key] = `[${tag}] ${current}`
      })
      return next
    })
  }

  async function handleSaveSettings() {
    await saveConfig({ instance, apiKey })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  async function handleFetch(targetUrl?: string) {
    const u = (typeof targetUrl === 'string' ? targetUrl : url).trim()
    if (!u || loading) return
    if (u !== url) setUrl(u)
    setLoading(true)
    setError('')
    setResult(null)
    setSource(null)
    setStatus('')
    setNames({})
    setWaking(false)
    // 4초 넘게 응답이 없으면 서버 cold start로 보고 안내 표시
    wakeTimer.current = window.setTimeout(() => setWaking(true), 4000)
    try {
      const { media, source: src } = await extractMedia(u)
      setResult(media)
      setSource(src)
      // 다운로드 여부와 무관하게 "불러온 기록"에 저장 (더보기 탭)
      const first = media.variants[0]
      if (first) {
        addViewedItem({
          sourceUrl: u,
          author: media.author || undefined,
          text: media.text || undefined,
          thumbnail: first.thumbnail,
          type: first.type,
          mediaUrl: first.url,
        }).catch(() => {})
      }
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '알 수 없는 오류가 발생했습니다.')
    } finally {
      if (wakeTimer.current !== null) {
        clearTimeout(wakeTimer.current)
        wakeTimer.current = null
      }
      setWaking(false)
      setLoading(false)
    }
  }

  async function handleDownload(variant: MediaVariant, index: number) {
    if (!result || downloading) return
    const key = `${variant.url}-${index}`
    setDownloading(key)
    setStatus('')
    try {
      // 사용자가 지정한 이름(없으면 기본값)으로 저장
      const name = (names[key] ?? defaultName(index)).trim() || defaultName(index)
      const filename = `${name}.${variant.ext}`
      const msg = await downloadMedia(variant.url, filename, variant.type)
      // 다운로드 기록에 저장
      await addHistoryItem({
        sourceUrl: url.trim(),
        mediaUrl: variant.url,
        thumbnail: variant.thumbnail,
        type: variant.type,
        quality: variant.quality,
        name,
        ext: variant.ext,
        author: result.author,
      })
      setStatus(msg)
    } catch (e) {
      setError(e instanceof Error ? e.message : '다운로드에 실패했습니다.')
    } finally {
      setDownloading(null)
    }
  }

  async function handlePaste() {
    try {
      // 네이티브(안드로이드/iOS)는 navigator.clipboard가 막히므로 Capacitor 플러그인 사용
      if (Capacitor.isNativePlatform()) {
        const { value } = await Clipboard.read()
        if (value) setUrl(value)
      } else {
        const text = await navigator.clipboard.readText()
        if (text) setUrl(text)
      }
    } catch {
      // 권한 거부/빈 클립보드 시 무시
    }
  }

  // 태그 chip 막대 (등록된 태그 + "+" 추가 버튼). 위치만 바뀌어 두 곳에서 재사용.
  const tagBar = (
    <div className="tags">
      <div className="tags__list">
        {tags.map((t) => (
          <div className="tags__chip" key={t}>
            <button
              className="tags__chip-apply"
              type="button"
              onClick={() => applyTag(t)}
              disabled={!result}
            >
              [{t}]
            </button>
            <button
              className="tags__chip-remove"
              type="button"
              onClick={() => handleRemoveTag(t)}
              aria-label={`${t} 태그 삭제`}
            >
              ×
            </button>
          </div>
        ))}
        <button
          className="tags__chip-add"
          type="button"
          onClick={openTagModal}
          aria-label="태그 추가"
        >
          +
        </button>
      </div>
    </div>
  )

  return (
    <main className="downloader">
      <header className="downloader__header">
        <h1 className="downloader__title">DOTORY DOWNLOADER</h1>
        <p className="downloader__subtitle">링크를 붙여넣으면 영상을 다운로드 받을 수 있습니다.</p>
      </header>

      <div className="downloader__form">
        <input
          className="downloader__input"
          type="url"
          inputMode="url"
          placeholder="여기에 링크 붙여넣기..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
        />
        <button className="downloader__paste" type="button" onClick={handlePaste}>
          붙여넣기
        </button>
      </div>

      <button
        className="downloader__submit"
        type="button"
        onClick={() => handleFetch()}
        disabled={loading || !url.trim()}
      >
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" />
            가져오는 중
          </>
        ) : (
          '동영상 불러오기'
        )}
      </button>

      {/* 동영상 불러오기 전: 태그 chip을 여기에 표시 */}
      {!result && tagBar}

      <button
        className="downloader__settings-toggle"
        type="button"
        onClick={() => setShowSettings((s) => !s)}
      >
        {/*{instance ? '⚙ cobalt 백엔드: 설정됨' : '⚙ cobalt 백엔드 설정 (로그인 없이 민감 영상)'}*/}
      </button>

      {showSettings && (
        <div className="settings">
          <label className="settings__label">cobalt 인스턴스 주소</label>
          <input
            className="settings__input"
            type="url"
            inputMode="url"
            placeholder="https://my-cobalt.example.com"
            value={instance}
            onChange={(e) => setInstance(e.target.value)}
          />
          <label className="settings__label">API 키 (인스턴스가 요구할 때만)</label>
          <input
            className="settings__input"
            type="text"
            placeholder="선택 사항"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <button className="settings__save" type="button" onClick={handleSaveSettings}>
            {saved ? '저장됨' : '저장'}
          </button>
          <p className="settings__hint">
            비워두면 일반 공개 트윗만 받는 기본(syndication) 방식으로 동작합니다.
          </p>
        </div>
      )}

      {loading && waking && (
        <p className="downloader__waking">
          서버를 깨우는 중이에요. 처음 사용할 땐 최대 1분 정도 걸릴 수 있어요. 잠시만 기다려주세요…
        </p>
      )}
      {error && <p className="downloader__error">{error}</p>}
      {status && <p className="downloader__status">{status}</p>}

      {result && (
        <section className="result">
          {source && (
            <span className="result__source">
              {/*{source === 'cobalt' ? 'cobalt 백엔드' : '기본(공개 트윗)'}*/}
            </span>
          )}
          {result.author && <p className="result__author">{result.author}</p>}
          {result.text && <p className="result__text">{result.text}</p>}

          <ul className="result__list">
            {result.variants.map((v, i) => {
              const key = `${v.url}-${i}`
              return (
                <li className="result__item" key={key}>
                  {v.thumbnail ? (
                    <img className="result__thumb" src={v.thumbnail} alt="" loading="lazy" />
                  ) : v.type !== 'photo' ? (
                    // 썸네일 이미지가 없으면(민감/비공개 영상) 첫 프레임 미리보기
                    <VideoThumb className="result__thumb" src={v.url} />
                  ) : null}
                  <div className="result__meta">
                    <textarea
                      className="result__name"
                      value={names[key] ?? defaultName(i)}
                      onChange={(e) => setNames((m) => ({ ...m, [key]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.preventDefault()
                      }}
                      rows={2}
                      spellCheck={false}
                      aria-label="파일 이름"
                    />
                  </div>
                  <button
                    className="result__download"
                    type="button"
                    onClick={() => handleDownload(v, i)}
                    disabled={downloading === key}
                  >
                    {downloading === key ? (
                      <>
                        <span className="spinner" aria-hidden="true" />
                        저장 중
                      </>
                    ) : (
                      '다운로드'
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* 동영상 불러온 뒤: 태그 chip을 결과 밑에 배치 */}
      {result && tagBar}

      {showTagModal && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setShowTagModal(false)}>
          <div className="modal__box" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal__title">태그 추가</h2>
            <input
              className="tags__modal-input"
              type="text"
              autoFocus
              placeholder="태그 입력 (예: 사람)"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
            />
            <div className="modal__actions">
              <button
                className="modal__btn modal__btn--cancel"
                type="button"
                onClick={() => setShowTagModal(false)}
              >
                취소
              </button>
              <button
                className="modal__btn modal__btn--confirm"
                type="button"
                onClick={handleAddTag}
              >
                등록
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default Downloader
