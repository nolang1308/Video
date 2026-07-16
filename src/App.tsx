import { useState } from 'react'
import BottomNav, { type Tab } from './components/BottomNav/BottomNav'
import Downloader from './components/Downloader/Downloader'
import History from './components/History/History'
import More from './components/More/More'
import './App.scss'

function App() {
  const [tab, setTab] = useState<Tab>('download')
  // 불러온 기록에서 "다시 불러오기" 할 URL (Downloader로 전달)
  const [reloadUrl, setReloadUrl] = useState<string | null>(null)

  function handleReload(url: string) {
    setReloadUrl(url)
    setTab('download')
  }

  return (
    <div className="app">
      {/* 다운로드 페이지는 한 화면에 들어오므로 스크롤 비활성화 */}
      <div className={`app__content ${tab === 'download' ? 'app__content--fixed' : ''}`}>
        {/* Downloader는 탭을 벗어나도 입력/결과 상태를 유지하도록 항상 마운트하고 표시만 토글 */}
        <div className="app__page" style={{ display: tab === 'download' ? 'flex' : 'none' }}>
          <Downloader reloadUrl={reloadUrl} onReloadHandled={() => setReloadUrl(null)} />
        </div>
        {/* 나머지 탭은 진입할 때마다 remount (최신 데이터 로드 + 진입 애니메이션) */}
        {tab === 'history' && (
          <div className="app__page" key="history">
            <History />
          </div>
        )}
        {tab === 'more' && (
          <div className="app__page" key="more">
            <More onReload={handleReload} />
          </div>
        )}
      </div>
      <BottomNav active={tab} onChange={setTab} />
    </div>
  )
}

export default App
