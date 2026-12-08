/**
 * 路线收藏页：收藏列表、删除、详情查看
 */
import $ from 'jquery'
import type { Route, Favorite } from '../types'
import { STRATEGY_LABEL, STRATEGY_DESC } from '../types'
import { storage } from '../storage'

export function initFavorites(): void {
  renderFavorites()

  // 删除收藏（事件委托 + 动画）
  $(document).on('click', '.btn-remove-fav', function () {
    const id = String($(this).data('id'))
    const $card = $(`#fav-${id}`)
    $card.fadeOut(220, () => {
      storage.removeFavorite(id)
      renderFavorites()
    })
  })

  // 查看详情
  $(document).on('click', '.btn-view-fav', function () {
    const id = String($(this).data('id'))
    const fav = storage.getFavorites().find((f) => f.id === id)
    if (!fav) return
    $('#fav-detail-title').text(fav.route.name)
    $('#fav-detail-body').html(buildDetail(fav.route))
    const modalEl = document.getElementById('fav-detail-modal')
    if (modalEl) {
      const api = (window as unknown as {
        bootstrap: { Modal: new (el: HTMLElement) => { show(): void } }
      }).bootstrap.Modal
      new api(modalEl).show()
    }
  })
}

/** 渲染收藏列表 */
function renderFavorites(): void {
  const favorites = storage.getFavorites()
  $('#fav-count').text(favorites.length)
  const $list = $('#favorite-list')

  if (!favorites.length) {
    $list.html(`<div class="col-12"><div class="alert alert-info text-center py-5">
      <i class="bi bi-star fs-1 d-block mb-3"></i>
      <h5 class="alert-heading">还没有收藏的路线</h5>
      <p class="mb-3">前往智能路线页生成并收藏你喜欢的行程方案。</p>
      <a href="../routes/index.html" class="btn btn-primary"><i class="bi bi-magic me-1"></i>去生成路线</a>
    </div></div>`)
    return
  }

  $list.html(
    favorites
      .map((fav, index) => {
        const route = fav.route
        const strategyClass = ['primary', 'success', 'warning'][['deep', 'relaxed', 'budget'].indexOf(route.strategy)]
        return `<div class="col-md-6 col-lg-4" id="fav-${fav.id}">
          <div class="card h-100 shadow-sm favorite-card">
            <div class="card-header bg-${strategyClass}-subtle d-flex justify-content-between align-items-center">
              <span class="badge bg-${strategyClass} rounded-pill">${STRATEGY_LABEL[route.strategy]}</span>
              <small class="text-muted">${formatDate(fav.createdAt)}</small>
            </div>
            <div class="card-body d-flex flex-column">
              <h5 class="card-title">${route.name}</h5>
              <p class="card-text small text-muted">${STRATEGY_DESC[route.strategy]}</p>
              <div class="row g-2 small text-center mb-3">
                <div class="col-4"><div class="border rounded py-1">匹配度<br /><strong>${route.matchScore}%</strong></div></div>
                <div class="col-4"><div class="border rounded py-1">门票<br /><strong class="text-danger">¥${route.totalCost}</strong></div></div>
                <div class="col-4"><div class="border rounded py-1">里程<br /><strong>${route.totalDistance}km</strong></div></div>
              </div>
              <div class="mt-auto d-flex gap-2">
                <button class="btn btn-sm btn-outline-primary flex-grow-1 btn-view-fav" data-id="${fav.id}">
                  <i class="bi bi-eye me-1"></i>查看详情
                </button>
                <button class="btn btn-sm btn-outline-danger btn-remove-fav" data-id="${fav.id}">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>`
      })
      .join(''),
  )
}

/** 收藏路线的完整行程详情 */
function buildDetail(route: Route): string {
  return `<div class="mb-3 row g-2">
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">策略<br /><strong>${STRATEGY_LABEL[route.strategy]}</strong></div></div>
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">天数<br /><strong>${route.days.length} 天</strong></div></div>
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">门票总额<br /><strong class="text-danger">¥${route.totalCost}</strong></div></div>
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">匹配度<br /><strong class="text-primary">${route.matchScore}%</strong></div></div>
  </div>
  ${route.days
    .map(
      (day) => `<div class="mb-3">
        <h6 class="border-bottom pb-1">第 ${day.day} 天 <small class="text-muted fw-normal">${day.spots.length} 个景点 · ¥${day.cost}</small></h6>
        <div class="small">${day.spots.map((s) => `<div class="py-1"><i class="bi ${s.icon} text-${s.theme} me-2"></i>${s.name} <span class="text-muted">· ${s.duration}h · ¥${s.ticket}</span></div>`).join('')}</div>
      </div>`,
    )
    .join('')}`
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
