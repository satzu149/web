/**
 * 偏好问卷页：数据采集、正则校验、画像构建
 *
 * 交互要点：
 * - 再次进入时会带出「上一次提交的画像」，只改要改的部分再提交即可，
 *   不必每次都从空白表单重新填写。
 * - 带出画像后提交视为「更新这份画像」（同一 id 原位替换），
 *   不会让「我的画像」数量每次提交都 +1；点「清空重填」则按新画像新增。
 */
import $ from 'jquery'
import { TAGS, PLAYS } from '../mockData'
import { validateQuestionnaire, buildProfile, getLatestProfile, type QuestionnaireInput } from '../profile'
import { storage } from '../storage'
import { currentUser } from '../auth'
import type { Profile } from '../types'
import { flushNow } from '../xmlStore'

/** 当前正在编辑的画像（表单由其回填而来）；null 表示新建 */
let editing: Profile | null = null
/** 【优化】待确认的问卷输入：首次提交先暂存并回显摘要，确认后才落库 */
let pendingInput: QuestionnaireInput | null = null

export function initQuestionnaire(): void {
  const user = currentUser()

  // 渲染标签选择卡片
  $('#tag-options').html(
    TAGS.map(
      (tag) => `<label class="col-auto">
        <input type="checkbox" class="btn-check tag-check" name="tag" id="tag-${tag.id}" value="${tag.id}" autocomplete="off" />
        <label class="btn btn-outline-primary tag-label" for="tag-${tag.id}">
          <i class="bi ${tag.icon} me-1"></i>${tag.name}
        </label>
      </label>`,
    ).join(''),
  )

  // 渲染热门玩法选择（与偏好标签独立，用 info 色区分）
  $('#play-options').html(
    PLAYS.map(
      (play) => `<label class="col-auto" title="${play.desc}">
        <input type="checkbox" class="btn-check play-check" name="play" id="play-${play.id}" value="${play.id}" autocomplete="off" />
        <label class="btn btn-outline-info tag-label" for="play-${play.id}">
          <i class="bi ${play.icon} me-1"></i>${play.name}
        </label>
      </label>`,
    ).join(''),
  )

  // 带出上次画像（必须放在选项渲染之后，否则勾不到刚生成的 checkbox）
  const latest = currentUser() ? getLatestProfile(storage.getProfiles()) : null
  if (latest) {
    editing = latest
    fillForm(latest)
    showEditingHint(true)
  } else if (user && !$('#q-name').val()) {
    $('#q-name').val(user.username)
  }
  // 未登录时把「数据属于账号」的提示显出来
  $('#q-login-hint').toggleClass('d-none', Boolean(user))

  // 清空重填：回到空白表单，提交时按新画像新增
  $('#reset-form').on('click', function (e) {
    e.preventDefault()
    editing = null
    ;($('#questionnaire-form')[0] as HTMLFormElement | undefined)?.reset()
    $('#questionnaire-form').removeClass('was-validated')
    $('.field-error').text('')
    $('#form-alert').addClass('d-none')
    if (user) $('#q-name').val(user.username)
    showEditingHint(false)
    // 【优化】清空重填时一并取消待确认状态
    pendingInput = null
    hideConfirmPanel()
  })

  // 表单提交
  $('#questionnaire-form').on('submit', function (e) {
    e.preventDefault()
    const selected = $('.tag-check:checked')
      .map(function () {
        return $(this).val() as string
      })
      .get()

    const selectedPlays = $('.play-check:checked')
      .map(function () {
        return $(this).val() as string
      })
      .get()

    // 已选标签按「上次的权重」排序：修改画像时保留原有权重顺序，
    // 新勾的标签排在后面，避免 DOM 顺序把权重重新洗牌
    const oldPrefs = editing?.preferences ?? {}
    selected.sort((a, b) => (oldPrefs[b] ?? 0) - (oldPrefs[a] ?? 0))

    const input: QuestionnaireInput = {
      name: String($('#q-name').val() ?? ''),
      days: String($('#q-days').val() ?? ''),
      budget: String($('#q-budget').val() ?? ''),
      pace: String($('input[name="pace"]:checked').val() ?? 'normal') as QuestionnaireInput['pace'],
      companion: String($('#q-companion').val() ?? ''),
      preferences: selected,
      plays: selectedPlays,
    }

    const result = validateQuestionnaire(input)
    $('.field-error').text('')
    $('#form-alert').addClass('d-none').removeClass('alert-danger alert-success')

    if (!result.ok) {
      Object.entries(result.errors).forEach(([field, msg]) => {
        $(`#err-${field}`).text(msg)
      })
      $('#form-alert').removeClass('d-none').addClass('alert-danger').text('请检查标红的输入项后再提交。')
      $('#questionnaire-form').addClass('was-validated')
      return
    }

    // 画像属于账号数据：未登录时不保存，先引导登录
    if (!currentUser()) {
      $('#form-alert')
        .removeClass('d-none alert-success')
        .addClass('alert-danger')
        .html(
          '画像会保存到你的账号下，请先<a href="/pages/login/index.html" class="alert-link">登录</a>或<a href="/pages/register/index.html" class="alert-link">注册</a>。',
        )
      return
    }

    // 【优化】需求确认摘要：首次提交只暂存输入并回显，点「确认无误」再次提交时才真正落库。
    // 用状态位而不是新页面，保持原有表单结构与提交流程不变。
    if (!pendingInput) {
      pendingInput = input
      showConfirmPanel(input)
      return
    }
    const confirmed = pendingInput
    pendingInput = null

    const profile = buildProfile(confirmed)
    const isUpdate = Boolean(editing)
    if (editing) {
      // 修改已有画像：沿用 id，原位更新，避免「我的画像」重复累加
      profile.id = editing.id
      storage.updateProfile(profile)
    } else {
      storage.addProfile(profile)
    }
    editing = profile

    $('#form-alert')
      .removeClass('d-none alert-danger')
      .addClass('alert-success')
      .text(isUpdate ? '画像已更新，正在为你重新规划路线…' : '画像已生成，正在为你规划路线…')

    // 动画反馈后跳转
    $('#submit-btn').prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>生成中')
    setTimeout(() => {
      // 先把画像写入 XML 再跳转，避免路线页 hydrate 时读不到刚提交的画像
      void flushNow().finally(() => {
        window.location.href = '../routes/index.html'
      })
    }, 700)
  })

  // 实时清除错误提示
  $('#questionnaire-form input, #questionnaire-form select').on('input change', function () {
    const id = $(this).attr('id')
    if (id) $(`#err-${id.replace(/^q-/, '')}`).text('')
    // 【优化】摘要展示期间一旦改动表单就回到编辑态，避免确认内容与表单不一致
    if (pendingInput) {
      pendingInput = null
      hideConfirmPanel()
    }
  })

  // 【优化】「返回修改」：丢弃待确认输入，恢复原来的提交按钮
  $('#confirm-back').on('click', function () {
    pendingInput = null
    hideConfirmPanel()
  })
}

/** 用已有画像回填整个表单 */
function fillForm(profile: Profile): void {
  $('#q-name').val(profile.name)
  $('#q-days').val(String(profile.days))
  $('#q-budget').val(String(profile.budget))
  $(`input[name="pace"][value="${profile.pace}"]`).prop('checked', true)
  if (profile.companion) $('#q-companion').val(profile.companion)

  // 标签按权重从高到低勾选（权重是提交顺序决定的，回填时保持同样的先后）
  Object.keys(profile.preferences ?? {})
    .sort((a, b) => (profile.preferences[b] ?? 0) - (profile.preferences[a] ?? 0))
    .forEach((tag) => $(`#tag-${tag}`).prop('checked', true))

  ;(profile.plays ?? []).forEach((id) => $(`#play-${id}`).prop('checked', true))
}

/** 切换「编辑已有画像 / 新建画像」的提示与按钮文案 */
function showEditingHint(editingMode: boolean): void {
  $('#edit-hint').toggleClass('d-none', !editingMode)
  $('#submit-btn').html(
    editingMode
      ? '<i class="bi bi-arrow-repeat me-1"></i>更新画像并重新规划路线'
      : '<i class="bi bi-check2-circle me-1"></i>生成画像并规划路线',
  )
}

// ============ 【优化】需求确认摘要（对标马蜂窝 AI 路书「需求校准后再生成」） ============

/** 显示确认面板：回显需求摘要、隐藏原提交按钮 */
function showConfirmPanel(input: QuestionnaireInput): void {
  $('#confirm-summary').html(buildSummaryHtml(input))
  $('#confirm-panel').removeClass('d-none')
  $('#submit-btn').addClass('d-none')
  $('#form-alert').addClass('d-none')
  $('#confirm-panel')[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

/** 隐藏确认面板，恢复原提交按钮（返回修改 / 表单变动 / 清空重填时调用） */
function hideConfirmPanel(): void {
  $('#confirm-panel').addClass('d-none')
  $('#submit-btn').removeClass('d-none')
}

/** 把问卷输入拼成一段可读的需求摘要；转义自由输入字段，避免注入 HTML */
function buildSummaryHtml(input: QuestionnaireInput): string {
  const esc = (s: string): string =>
    s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)
  const paceText: Record<string, string> = { relaxed: '轻松', normal: '适中', intense: '紧凑' }
  const tagNames = (input.preferences ?? [])
    .map((id) => TAGS.find((t) => t.id === id)?.name)
    .filter((n): n is string => Boolean(n))
  const playNames = (input.plays ?? [])
    .map((id) => PLAYS.find((p) => p.id === id)?.name)
    .filter((n): n is string => Boolean(n))
  return `<div class="fw-bold mb-2"><i class="bi bi-list-check me-1"></i>请确认你的出游需求</div>
    <div class="mb-1">${esc(input.name)} · ${input.days} 天 · 预算 ¥${input.budget} · ${paceText[input.pace] ?? '适中'}节奏 · ${esc(input.companion || '未填写')}</div>
    <div class="mb-1">偏好：${tagNames.length ? tagNames.map(esc).join('、') : '无'}</div>
    <div>想玩：${playNames.length ? playNames.map(esc).join('、') : '不限'}</div>
    <hr class="my-2" /><div class="text-muted">确认后将据此生成画像并规划三套路线；点「返回修改」可继续调整。</div>`
}
