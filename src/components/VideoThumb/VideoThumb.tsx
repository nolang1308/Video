import { useEffect, useRef } from 'react'

interface VideoThumbProps {
  src: string
  className?: string
}

/**
 * 영상 미리보기 썸네일.
 * 안드로이드 WebView는 영상의 "정지된 첫 프레임"을 잘 그리지 못하므로,
 * muted + loop + autoPlay로 소리 없이 짧게 반복 재생되는 미리보기를 보여준다.
 * (정지 프레임 캡처/표시보다 안드로이드에서 훨씬 안정적이다.)
 */
function VideoThumb({ src, className }: VideoThumbProps) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    // 일부 WebView는 autoPlay 속성만으로 시작하지 않으므로 명시적으로 호출
    const tryPlay = () => v.play().catch(() => {})
    tryPlay()
    v.addEventListener('loadeddata', tryPlay)
    return () => v.removeEventListener('loadeddata', tryPlay)
  }, [src])

  return (
    <video
      ref={ref}
      className={className}
      src={src}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
    />
  )
}

export default VideoThumb
