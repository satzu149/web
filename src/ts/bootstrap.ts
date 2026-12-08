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
import { initRegister } from './pages/register'
import { initLogin } from './pages/login'
import { initAuth } from './pages/auth'
import { currentUser, logout } from './auth'
import { createRouter, navigate } from './router'

/** 页面初始化器映射 */
const initializers: Record<string, () => void> = {
  home: initHome,
  questionnaire: initQuestionnaire,
  spots: initSpots,
  routes: initRoutes,
  favorites: initFavorites,
  admin: initAdmin,
  register: initRegister,
  login: initLogin,
  auth: initAuth,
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
  // 全局登录状态区渲染
  renderAuthNav()
  // 页面入场动画由 CSS（main 的 xq-page-in）负责：
  // 不能用 jQuery hide().fadeIn()，那会让 main 先 display:none 一帧，
  // 造成「页面闪一下空白 / 页脚先上移再下移」的跳页错觉，
  // 且会影响初始化时对容器尺寸的测量（地图、图表）。
}

/** 渲染侧边栏登录状态：未登录显示登录/注册，已登录显示用户名与退出 */
function renderAuthNav(): void {
  const user = currentUser()
  const $nav = $('#auth-nav')
  if (user) {
    $nav.html(`
      <div class="nav-link text-primary-emphasis px-3"><i class="bi bi-person-circle me-1"></i>${escapeHtml(user.username)}</div>
      <a href="#" class="nav-link px-3" id="btn-logout"><i class="bi bi-box-arrow-right me-1"></i>退出登录</a>`)
    $('#btn-logout').on('click', function (e) {
      e.preventDefault()
      logout()
      location.reload()
    })
  } else {
    $nav.html(`
      <a class="nav-link px-3" href="/pages/login/index.html"><i class="bi bi-box-arrow-in-right me-1"></i>登录</a>
      <a class="btn btn-primary btn-sm mx-3 mt-2" href="/pages/register/index.html"><i class="bi bi-person-plus me-1"></i>注册</a>`)
  }
}

/** HTML 转义 */
function escapeHtml(text: string): string {
  return $('<div>').text(text).html() ?? ''
}

/** 后台 Tab 与 Hash 路由同步 */
function setupAdminTabs(): void {
  const validTabs = ['spots', 'templates', 'stats', 'backup']
  const tabMap: Record<string, string> = {
    spots: '#pane-spots',
    templates: '#pane-templates',
    stats: '#pane-stats',
    backup: '#pane-backup',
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
      backup: (hash) => {
        activateTab(hash)
        // 触发备份面板刷新
        window.dispatchEvent(new Event('hashchange-backup'))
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

/** 根据当前路径高亮侧边栏导航项 */
function highlightNav(): void {
  const path = location.pathname
  $('#main-nav a').each(function () {
    const href = $(this).attr('href') ?? ''
    if (href && path.endsWith(href.replace(/^\//, ''))) {
      $(this).addClass('active').attr('aria-current', 'page')
    }
  })
}
