/**
 * 景点浏览页：列表渲染、标签筛选、搜索、详情弹窗
 */
import $ from 'jquery'
import type { Spot } from '../types'
import { TAGS } from '../mockData'
import { storage } from '../storage'

let allSpots: Spot[] = []
let activeTag = 'all'
let keyword = ''

export function initSpots(): void {
  allSpots = storage.getSpots()

  // 渲染筛选标签
  $('#filter-tags').html(
    `<button type="button" class="btn btn-sm btn-primary filter-btn active" data-tag="all">全部 <span class="badge bg-light text-dark">${allSpots.length}</span></button>` +
      TAGS.map((tag) => {
        const count = allSpots.filter((s) => s.tags.includes(tag.id)).length
        return `<button type="button" class="btn btn-sm btn-outline-secondary filter-btn" data-tag="${tag.id}">
          <i class="bi ${tag.icon} me-1"></i>${tag.name} <span class="badge bg-secondary-subtle text-secondary-emphasis">${count}</span>
        </button>`
      }).join(''),
  )

  // 筛选按钮点击（jQuery 事件 + 动画）
  $(document).on('click', '.filter-btn', function () {
    activeTag = String($(this).data('tag'))
    $('.filter-btn').removeClass('active btn-primary').addClass('btn-outline-secondary')
    $(this).addClass('active btn-primary').removeClass('btn-outline-secondary')
    renderSpots()
  })

  // 搜索输入
  $('#spot-search').on('input', function () {
    keyword = String($(this).val() ?? '').trim().toLowerCase()
    renderSpots()
  })

  // 详情弹窗：点击卡片查看按钮
  $(document).on('click', '.btn-detail', function () {
    const id = String($(this).data('id'))
    const spot = allSpots.find((s) => s.id === id)
    if (!spot) return
    $('#detail-title').text(spot.name)
    $('#detail-body').html(buildDetailHtml(spot))
    const modalEl = document.getElementById('spot-detail-modal')
    if (modalEl) {
      const api = (window as unknown as {
        bootstrap: { Modal: new (el: HTMLElement) => { show(): void } }
      }).bootstrap.Modal
      new api(modalEl).show()
    }
  })

  renderSpots()
}

/** 根据筛选条件渲染景点卡片 */
function renderSpots(): void {
  const list = allSpots.filter((spot) => {
    const tagOk = activeTag === 'all' || spot.tags.includes(activeTag)
    const keywordOk =
      !keyword ||
      spot.name.toLowerCase().includes(keyword) ||
      spot.city.includes(keyword) ||
      spot.district.includes(keyword) ||
      spot.tags.some((t) => TAGS.find((tag) => tag.id === t)?.name.includes(keyword))
    return tagOk && keywordOk
  })

  $('#spot-count').text(list.length)
  const $grid = $('#spot-grid')
  $grid.fadeOut(120, () => {
    $grid.html(
      list.length
        ? list.map(buildCardHtml).join('')
        : '<div class="col-12"><div class="alert alert-info">没有符合条件的景点，试试更换筛选条件。</div></div>',
    )
    $grid.fadeIn(180)
  })
}

/** 单个景点卡片 */
function buildCardHtml(spot: Spot): string {
  const tagBadges = spot.tags
    .map((t) => {
      const tag = TAGS.find((x) => x.id === t)
      return tag ? `<span class="badge bg-secondary-subtle text-secondary-emphasis rounded-pill">${tag.name}</span>` : ''
    })
    .join(' ')

  return `<div class="col-md-6 col-lg-4">
    <div class="card h-100 shadow-sm spot-card">
      <div class="card-header d-flex align-items-center justify-content-between bg-${spot.theme}-subtle">
        <span class="text-${spot.theme}"><i class="bi ${spot.icon} fs-4"></i></span>
        <span class="badge bg-warning text-dark"><i class="bi bi-star-fill me-1"></i>${spot.rating}</span>
      </div>
      <div class="card-body d-flex flex-column">
        <h5 class="card-title mb-1">${spot.name}</h5>
        <p class="card-text text-muted small mb-2"><i class="bi bi-geo-alt me-1"></i>${spot.city} · ${spot.district}</p>
        <div class="mb-2">${tagBadges}</div>
        <p class="card-text small flex-grow-1">${spot.desc}</p>
        <div class="d-flex justify-content-between align-items-center mt-3">
          <span class="fw-bold text-danger">¥${spot.ticket}<small class="text-muted fw-normal"> /人</small></span>
          <button class="btn btn-sm btn-outline-primary btn-detail" data-id="${spot.id}">
            查看详情 <i class="bi bi-arrow-right"></i>
          </button>
        </div>
      </div>
    </div>
  </div>`
}

/** 详情弹窗内容 */
function buildDetailHtml(spot: Spot): string {
  const tagBadges = spot.tags
    .map((t) => {
      const tag = TAGS.find((x) => x.id === t)
      return tag
        ? `<span class="badge bg-primary-subtle text-primary-emphasis rounded-pill px-3 py-2 me-2 mb-2"><i class="bi ${tag.icon} me-1"></i>${tag.name}</span>`
        : ''
    })
    .join('')

  return `<div class="row g-3">
    <div class="col-12"><p class="mb-0">${spot.desc}</p></div>
    <div class="col-md-6"><strong>所在区域：</strong>${spot.city} · ${spot.district}</div>
    <div class="col-md-6"><strong>门票价格：</strong><span class="text-danger fw-bold">¥${spot.ticket}</span> / 人</div>
    <div class="col-md-6"><strong>建议时长：</strong>${spot.duration} 小时</div>
    <div class="col-md-6"><strong>综合评分：</strong><i class="bi bi-star-fill text-warning"></i> ${spot.rating} / 5</div>
    <div class="col-12"><hr class="my-2" /><strong>景点标签</strong><div class="mt-2">${tagBadges}</div></div>
    <div class="col-12"><div class="alert alert-info py-2 mb-0 small">
      <i class="bi bi-info-circle me-1"></i>本景点为课程演示用模拟数据，不涉及真实门票预订。
    </div></div>
  </div>`
}
