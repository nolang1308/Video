import './BottomNav.scss'

export type Tab = 'history' | 'download' | 'more'

interface NavItem {
  tab: Tab
  label: string
}

const ITEMS: NavItem[] = [
  { tab: 'history', label: '다운로드 기록' },
  { tab: 'download', label: '홈' },
  { tab: 'more', label: '검색기록' },
]

interface BottomNavProps {
  active: Tab
  onChange: (tab: Tab) => void
}

function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className="bottom-nav">
      {ITEMS.map((item) => (
        <button
          key={item.tab}
          type="button"
          className={`bottom-nav__item ${active === item.tab ? 'bottom-nav__item--active' : ''}`}
          onClick={() => onChange(item.tab)}
        >
          <span className="bottom-nav__label">{item.label}</span>
        </button>
      ))}
    </nav>
  )
}

export default BottomNav
