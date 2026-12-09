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
import { flushNow } from './xmlStore'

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
  // 全局登录状态区渲染（注册 / 登录 / 退出登录入口，必须保留）
  renderAuthNav()
  // 页面入场由 CSS（main 的透明度淡入）负责：
  // 不用 jQuery hide().fadeIn()，避免先 display:none 一帧造成的空白闪烁。
}

/** 渲染右上角账号小卡片：未登录显示登录/注册，已登录显示用户名与退出 */
function renderAuthNav(): void {
  const user = currentUser()
  const $widget = $('#account-widget')
  if (!$widget.length) return
  if (user) {
    $widget.html(`
      <i class="bi bi-person-circle"></i>
      <span class="account-name">${escapeHtml(user.username)}</span>
      <span class="account-sep" aria-hidden="true"></span>
      <a href="#" class="account-action" id="btn-logout">退出</a>`)
    $('#btn-logout').on('click', function (e) {
      e.preventDefault()
      logout()
      // 先把「已退出」落盘再刷新：否则刷新时 hydrate 会从文件里把登录态恢复回来
      void flushNow().finally(() => location.reload())
    })
  } else {
    $widget.html(`
      <a href="/pages/login/index.html" class="account-action"><i class="bi bi-box-arrow-in-right me-1"></i>登录</a>
      <a href="/pages/register/index.html" class="btn btn-primary btn-sm">注册</a>`)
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
