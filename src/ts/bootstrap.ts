/**
 * 应用入口分发器
 * 通过 <body> 的 page-* class 识别当前页面，调用对应模块初始化
 */
import $ from 'jquery'
import { initHome } from './pages/home'
import { initQuestionnaire } from './pages/questionnaire'
import { initSpots } from './pages/spots'
import { initRoutes } from './pages/routes'
import { initFavorites } from './pages/favorites'
import { initAdmin } from './pages/admin'
import { createRouter, navigate } from './router'

/** 页面初始化器映射 */
const initializers: Record<string, () => void> = {
  home: initHome,
  questionnaire: initQuestionnaire,
  spots: initSpots,
  routes: initRoutes,
  favorites: initFavorites,
  admin: initAdmin,
}

/** 检测当前页面标识 */
function detectPage(): string {
  const classes = document.body.className.split(/\s+/)
  const pageClass = classes.find((c) => c.startsWith('page-'))
  return pageClass ? pageClass.replace('page-', '') : 'home'
}

/** 启动应用 */
export function bootstrap(): void {
  const page = detectPage()
  initializers[page]?.()

  // 后台页：hash 与 Tab 双向同步（路由交互演示）
  if (page === 'admin') {
    setupAdminTabs()
  }

  // 全局导航高亮
  highlightNav()
  // 全局淡入
  $('main').hide().fadeIn(200)
}

/** 后台 Tab 与 Hash 路由同步 */
function setupAdminTabs(): void {
  const validTabs = ['spots', 'templates', 'stats']
  const tabMap: Record<string, string> = {
    spots: '#pane-spots',
    templates: '#pane-templates',
    stats: '#pane-stats',
  }

  createRouter(
    {
      default: () => {
        navigate('spots')
      },
      spots: (hash) => activateTab(hash),
      templates: (hash) => activateTab(hash),
      stats: (hash) => {
        activateTab(hash)
        // 触发统计图表重绘
        window.dispatchEvent(new Event('hashchange-stats'))
      },
    },
    'spots',
  )

  function activateTab(hash: string): void {
    if (!validTabs.includes(hash)) return
    const trigger = document.querySelector<HTMLElement>(`button[data-bs-target="${tabMap[hash]}"]`)
    if (!trigger) return
    const tabApi = (window as unknown as {
      bootstrap: { Tab: new (el: HTMLElement) => { show(): void } }
    }).bootstrap.Tab
    new tabApi(trigger).show()
  }

  // 点击 Tab 时同步 hash
  document.querySelectorAll<HTMLElement>('button[data-bs-target^="#pane-"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-bs-target') ?? ''
      const key = Object.entries(tabMap).find(([, pane]) => pane === target)?.[0]
      if (key && currentHashSafe() !== key) navigate(key)
    })
  })
}

function currentHashSafe(): string {
  return location.hash.replace(/^#\/?/, '')
}

/** 根据当前路径高亮导航项 */
function highlightNav(): void {
  const path = location.pathname
  $('#main-nav .nav-link').each(function () {
    const href = $(this).attr('href') ?? ''
    if (href && path.endsWith(href.replace(/^\//, ''))) {
      $(this).addClass('active').attr('aria-current', 'page')
    }
  })
}
