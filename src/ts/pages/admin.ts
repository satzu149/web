/**
 * 管理后台：景点维护、路线模板管理、用户偏好可视化统计
 */
import $ from 'jquery'
import type { Spot, RouteTemplate, Profile } from '../types'
import { STRATEGY_LABEL } from '../types'
import { TAGS, DEFAULT_SPOTS } from '../mockData'
import { storage, uid } from '../storage'
import { getTagRanking } from '../profile'
import { barChart, donutChart, type ChartDatum } from '../charts'
import { currentSource, isPersistenceAvailable, dumpStoreXml, restoreStoreXml, flushNow } from '../xmlStore'

const DEFAULT_SPOT_COUNT = DEFAULT_SPOTS.length

let spots: Spot[] = []
let templates: RouteTemplate[] = []
let editingSpotId: string | null = null
let editingTemplateId: string | null = null

export function initAdmin(): void {
  spots = storage.getSpots()
  templates = storage.getTemplates()

  // 渲染弹窗中的标签复选框
  $('#spot-tag-options').html(
    TAGS.map(
      (tag) => `<div class="form-check">
        <input class="form-check-input spot-tag-check" type="checkbox" id="spot-tag-${tag.id}" value="${tag.id}" />
        <label class="form-check-label" for="spot-tag-${tag.id}">${tag.name}</label>
      </div>`,
    ).join(''),
  )
  $('#tpl-tag-options').html(
    TAGS.map(
      (tag) => `<div class="form-check">
        <input class="form-check-input tpl-tag-check" type="checkbox" id="tpl-tag-${tag.id}" value="${tag.id}" />
        <label class="form-check-label" for="tpl-tag-${tag.id}">${tag.name}</label>
      </div>`,
    ).join(''),
  )

  renderSpotTable()
  renderTemplateTable()
  renderStats()

  // —— 景点维护 ——
  $('#btn-add-spot').on('click', () => openSpotModal())
  $('#spot-form').on('submit', submitSpotForm)
  $(document).on('click', '.btn-edit-spot', function () {
    const spot = spots.find((s) => s.id === String($(this).data('id')))
    if (spot) openSpotModal(spot)
  })
  $(document).on('click', '.btn-delete-spot', function () {
    const id = String($(this).data('id'))
    spots = spots.filter((s) => s.id !== id)
    storage.saveSpots(spots)
    renderSpotTable()
  })
  $('#btn-reset-spots').on('click', function () {
    if (confirm(`确定恢复全部 ${DEFAULT_SPOT_COUNT} 个默认景点吗？当前修改将被覆盖。`)) {
      spots = storage.resetSpots()
      renderSpotTable()
    }
  })

  // —— 路线模板维护 ——
  $('#btn-add-template').on('click', () => openTemplateModal())
  $('#template-form').on('submit', submitTemplateForm)
  $(document).on('click', '.btn-edit-template', function () {
    const t = templates.find((x) => x.id === String($(this).data('id')))
    if (t) openTemplateModal(t)
  })
  $(document).on('click', '.btn-delete-template', function () {
    templates = templates.filter((x) => x.id !== String($(this).data('id')))
    storage.saveTemplates(templates)
    renderTemplateTable()
  })
  $(document).on('change', '.tpl-enabled', function () {
    const t = templates.find((x) => x.id === String($(this).data('id')))
    if (t) {
      t.enabled = $(this).is(':checked')
      storage.saveTemplates(templates)
    }
  })
  $('#btn-reset-templates').on('click', function () {
    if (confirm('确定恢复默认路线模板吗？')) {
      templates = storage.resetTemplates()
      renderTemplateTable()
    }
  })

  // —— 统计 tab 切换时重绘（点击 / hash 路由两种方式） ——
  $('button[data-bs-target="#pane-stats"]').on('click', renderStats)
  window.addEventListener('hashchange-stats', renderStats)

  // —— 数据备份 ——
  initDataBackup()
}

/* ========== 数据备份（XML 持久化） ========== */

function initDataBackup(): void {
  renderStoreInfo()

  $('button[data-bs-target="#pane-backup"]').on('click', renderStoreInfo)
  window.addEventListener('hashchange-backup', renderStoreInfo)

  // 立即保存：跳过防抖，直接把当前数据写进 data/store.xml
  $('#btn-store-save').on('click', async function () {
    const $btn = $(this)
    $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-1"></span>写入中…')
    const ok = await flushNow()
    $btn.prop('disabled', false).html('<i class="bi bi-cloud-arrow-up me-1"></i>立即保存到文件')
    $('#store-hint')
      .removeClass('alert-light alert-success alert-warning')
      .addClass(ok ? 'alert-success' : 'alert-warning')
      .html(
        ok
          ? '<i class="bi bi-check-circle me-1"></i>已写入 <code>data/store.xml</code>。'
          : '<i class="bi bi-exclamation-triangle me-1"></i>写入失败：未检测到持久化服务，请用「导出 XML」保存备份。',
      )
    // 稍后再刷新统计，避免把刚显示的写入结果立刻覆盖掉
    setTimeout(renderStoreInfo, 2500)
  })

  // 导出：浏览器下载一份 XML
  $('#btn-store-export').on('click', () => {
    const xml = dumpStoreXml()
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `travel-store-${new Date().toISOString().slice(0, 10)}.xml`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  })

  // 导入：读取本地 XML 覆盖当前数据，并同步到文件
  $('#btn-store-import').on('click', () => $('#store-import-file').trigger('click'))
  $('#store-import-file').on('change', function (this: HTMLInputElement) {
    const file = this.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      const text = String(reader.result ?? '')
      if (!text.includes('<travel-store')) {
        alert('导入失败：这不是本系统的 XML 数据文件。')
        return
      }
      if (!confirm('导入会覆盖当前的账号、画像、路线与收藏，确定继续吗？')) return
      if (!restoreStoreXml(text)) {
        alert('导入失败：XML 内容无法解析。')
        return
      }
      await flushNow()
      location.reload()
    }
    reader.readAsText(file, 'utf-8')
    this.value = ''
  })
}

/** 刷新备份面板的状态、统计与 XML 预览 */
function renderStoreInfo(): void {
  const users = storage.getUsers()
  const spotCount = storage.getSpots().length
  const profiles = storage.getProfiles()
  const favorites = storage.getFavorites()

  $('#store-users').text(users.length)
  $('#store-spots').text(spotCount)
  $('#store-profiles').text(profiles.length)
  $('#store-favorites').text(favorites.length)

  const $status = $('#store-status')
  $status.removeClass('bg-secondary bg-success bg-warning text-dark')
  if (isPersistenceAvailable()) {
    $status.addClass('bg-success').text(currentSource() === 'server' ? '已连接 XML 文件' : '已写入本地文件')
    $('#store-hint')
      .removeClass('alert-warning alert-light alert-success')
      .addClass('alert-light border')
      .html('<i class="bi bi-check-circle me-1"></i>数据来源：项目根目录 <code>data/store.xml</code>，每次修改自动写入，换端口或换浏览器都不会丢。')
  } else {
    $status.addClass('bg-warning text-dark').text('仅浏览器本地')
    $('#store-hint')
      .removeClass('alert-light border alert-success')
      .addClass('alert-warning')
      .html('<i class="bi bi-exclamation-triangle me-1"></i>当前没有持久化服务（静态部署或 file:// 打开），数据只在该浏览器内。请用「导出 XML」备份。')
  }

  const lines = dumpStoreXml().split('\n')
  const head = lines.slice(0, 22).join('\n')
  $('#store-preview').text(lines.length > 22 ? `${head}\n… 共 ${lines.length} 行` : head)
}

/* ========== 景点维护 ========== */

function renderSpotTable(): void {
  $('#spot-total').text(spots.length)
  const rows = spots
    .map((s) => {
      const tags = s.tags
        .map((t) => TAGS.find((x) => x.id === t)?.name ?? t)
        .join('、')
      return `<tr>
        <td><i class="bi ${s.icon} text-${s.theme} me-1"></i>${s.name}</td>
        <td>${s.city} · ${s.district}</td>
        <td class="small">${tags}</td>
        <td class="text-danger fw-semibold">¥${s.ticket}</td>
        <td>${s.duration}h</td>
        <td><i class="bi bi-star-fill text-warning"></i> ${s.rating}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary btn-edit-spot" data-id="${s.id}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger btn-delete-spot" data-id="${s.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`
    })
    .join('')
  $('#spot-table-body').html(rows || '<tr><td colspan="7" class="text-center text-muted">暂无景点数据</td></tr>')
}

function openSpotModal(spot?: Spot): void {
  editingSpotId = spot?.id ?? null
  $('#spot-modal-title').text(spot ? '编辑景点' : '新增景点')
  const spotForm = $('#spot-form').get(0) as HTMLFormElement | undefined
  spotForm?.reset()

  if (spot) {
    $('#spot-name').val(spot.name)
    $('#spot-city').val(spot.city)
    $('#spot-district').val(spot.district)
    $('#spot-address').val(spot.address ?? '')
    $('#spot-lng').val(String(spot.lng))
    $('#spot-lat').val(String(spot.lat))
    $('#spot-ticket').val(String(spot.ticket))
    $('#spot-duration').val(String(spot.duration))
    $('#spot-rating').val(String(spot.rating))
    $('#spot-desc').val(spot.desc)
    $('#spot-icon').val(spot.icon)
    $('#spot-theme').val(spot.theme)
    spot.tags.forEach((t) => $(`#spot-tag-${t}`).prop('checked', true))
  } else {
    $('#spot-theme').val('primary')
    $('#spot-icon').val('bi-geo-alt')
  }
  $('#spot-alert').addClass('d-none')
  showModal('spot-modal')
}

/** 显示 Bootstrap 弹窗 */
function showModal(id: string): void {
  const el = document.getElementById(id)
  if (!el) return
  const api = (window as unknown as {
    bootstrap: { Modal: new (element: HTMLElement) => { show(): void } }
  }).bootstrap.Modal
  new api(el).show()
}

function submitSpotForm(e: JQuery.SubmitEvent): void {
  e.preventDefault()
  const name = String($('#spot-name').val() ?? '').trim()
  const city = String($('#spot-city').val() ?? '').trim()
  const lng = String($('#spot-lng').val() ?? '').trim()
  const lat = String($('#spot-lat').val() ?? '').trim()
  const ticket = String($('#spot-ticket').val() ?? '')
  const tags = $('.spot-tag-check:checked')
    .map(function () {
      return String($(this).val())
    })
    .get()

  // 正则校验：名称 2-20 位、门票非负整数、经纬度合法范围
  const lngOk = /^-?\d{1,3}(\.\d{1,6})?$/.test(lng) && Number(lng) >= -180 && Number(lng) <= 180
  const latOk = /^-?\d{1,2}(\.\d{1,6})?$/.test(lat) && Number(lat) >= -90 && Number(lat) <= 90
  if (!/^[\u4e00-\u9fa5a-zA-Z·\s]{2,20}$/.test(name) || !/^\d{1,4}$/.test(ticket) || !city || tags.length === 0 || !lngOk || !latOk) {
    $('#spot-alert').removeClass('d-none').text('请填写合法名称（2-20字）、城市、门票（0-9999整数）、有效经纬度并至少选择 1 个标签。')
    return
  }

  const data: Spot = {
    id: editingSpotId ?? uid('spot'),
    name,
    city,
    district: String($('#spot-district').val() ?? '').trim() || '中心片区',
    address: String($('#spot-address').val() ?? '').trim() || '暂无详细地址',
    tags,
    plays: [],
    heat: 3,
    young: false,
    lng: Number(lng),
    lat: Number(lat),
    ticket: Number(ticket),
    duration: Number($('#spot-duration').val()) || 2,
    rating: Number($('#spot-rating').val()) || 4.0,
    desc: String($('#spot-desc').val() ?? '').trim() || '暂无描述的景点。',
    icon: String($('#spot-icon').val() ?? 'bi-geo-alt'),
    theme: String($('#spot-theme').val() ?? 'primary'),
  }

  if (editingSpotId) {
    spots = spots.map((s) => (s.id === editingSpotId ? data : s))
  } else {
    spots.unshift(data)
  }
  storage.saveSpots(spots)
  renderSpotTable()
  const modal = $('#spot-modal').get(0)
  if (modal) {
    // 通过 Bootstrap 实例关闭弹窗
    const instance = (window as unknown as { bootstrap: { Modal: { getInstance(el: Element): { hide(): void } } } }).bootstrap.Modal.getInstance(modal)
    instance?.hide()
  }
}

/* ========== 路线模板维护 ========== */

function renderTemplateTable(): void {
  $('#template-total').text(templates.length)
  const rows = templates
    .map((t) => {
      const tagNames = t.tagIds.map((id) => TAGS.find((x) => x.id === id)?.name ?? id).join('、')
      return `<tr>
        <td>${t.name}</td>
        <td><span class="badge bg-secondary">${STRATEGY_LABEL[t.strategy]}</span></td>
        <td class="small">${tagNames}</td>
        <td>${t.days} 天</td>
        <td><div class="form-check form-switch">
          <input class="form-check-input tpl-enabled" type="checkbox" data-id="${t.id}" ${t.enabled ? 'checked' : ''} />
        </div></td>
        <td>
          <button class="btn btn-sm btn-outline-primary btn-edit-template" data-id="${t.id}"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger btn-delete-template" data-id="${t.id}"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`
    })
    .join('')
  $('#template-table-body').html(rows || '<tr><td colspan="6" class="text-center text-muted">暂无模板</td></tr>')
}

function openTemplateModal(t?: RouteTemplate): void {
  editingTemplateId = t?.id ?? null
  $('#template-modal-title').text(t ? '编辑路线模板' : '新增路线模板')
  const tplForm = $('#template-form').get(0) as HTMLFormElement | undefined
  tplForm?.reset()

  if (t) {
    $('#tpl-name').val(t.name)
    $('#tpl-strategy').val(t.strategy)
    $('#tpl-days').val(String(t.days))
    $('#tpl-desc').val(t.desc)
    t.tagIds.forEach((id) => $(`#tpl-tag-${id}`).prop('checked', true))
  }
  $('#template-alert').addClass('d-none')
  showModal('template-modal')
}

function submitTemplateForm(e: JQuery.SubmitEvent): void {
  e.preventDefault()
  const name = String($('#tpl-name').val() ?? '').trim()
  const tagIds = $('.tpl-tag-check:checked')
    .map(function () {
      return String($(this).val())
    })
    .get()
  if (!/^[\u4e00-\u9fa5a-zA-Z0-9\s]{2,24}$/.test(name) || tagIds.length === 0) {
    $('#template-alert').removeClass('d-none').text('模板名称需为 2-24 位，并至少选择 1 个标签。')
    return
  }

  const data: RouteTemplate = {
    id: editingTemplateId ?? uid('tpl'),
    name,
    strategy: String($('#tpl-strategy').val()) as RouteTemplate['strategy'],
    tagIds,
    days: Number($('#tpl-days').val()) || 2,
    desc: String($('#tpl-desc').val() ?? '').trim(),
    enabled: true,
  }

  if (editingTemplateId) {
    templates = templates.map((t) => (t.id === editingTemplateId ? data : t))
  } else {
    templates.unshift(data)
  }
  storage.saveTemplates(templates)
  renderTemplateTable()
  const modal = $('#template-modal').get(0)
  if (modal) {
    const instance = (window as unknown as { bootstrap: { Modal: { getInstance(el: Element): { hide(): void } } } }).bootstrap.Modal.getInstance(modal)
    instance?.hide()
  }
}

/* ========== 偏好可视化统计 ========== */

function renderStats(): void {
  const profiles: Profile[] = storage.getProfiles()
  $('#stat-questionnaire').text(profiles.length)

  // 标签偏好排行（累计权重）
  const tagTotals: Record<string, number> = {}
  profiles.forEach((p) => {
    Object.entries(p.preferences).forEach(([tag, weight]) => {
      tagTotals[tag] = (tagTotals[tag] || 0) + weight
    })
  })
  const barData: ChartDatum[] = TAGS.map((tag) => ({ label: tag.name, value: tagTotals[tag.id] || 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)
  $('#chart-tags').html(barChart(barData))

  // 节奏分布
  const paceMap: Record<string, number> = { relaxed: 0, normal: 0, intense: 0 }
  profiles.forEach((p) => {
    paceMap[p.pace] = (paceMap[p.pace] || 0) + 1
  })
  $('#chart-pace').html(
    donutChart([
      { label: '轻松', value: paceMap.relaxed },
      { label: '适中', value: paceMap.normal },
      { label: '紧凑', value: paceMap.intense },
    ]),
  )

  // 预算区间分布
  const budgetMap = { '低（<1000）': 0, '中（1000-3000）': 0, '高（>3000）': 0 }
  profiles.forEach((p) => {
    if (p.budget < 1000) budgetMap['低（<1000）']++
    else if (p.budget <= 3000) budgetMap['中（1000-3000）']++
    else budgetMap['高（>3000）']++
  })
  $('#chart-budget').html(
    donutChart(
      Object.entries(budgetMap).map(([label, value]) => ({ label, value })),
    ),
  )

  // 最近问卷列表
  $('#recent-profiles').html(
    profiles.length
      ? profiles
          .slice(0, 5)
          .map((p) => {
            const ranking = getTagRanking(p)
            return `<tr><td>${p.name}</td><td>${p.days} 天</td><td class="text-danger">¥${p.budget}</td>
              <td class="small">${ranking.slice(0, 3).map((t) => t.name).join('、')}</td>
              <td class="small text-muted">${new Date(p.createdAt).toLocaleDateString()}</td></tr>`
          })
          .join('')
      : '<tr><td colspan="5" class="text-center text-muted">暂无问卷数据</td></tr>',
  )
}
