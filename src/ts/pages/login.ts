/**
 * 登录页：格式校验、账号密码核对、登录状态写入本地
 * 支持传入选择器配置，供首页「登录 / 注册」合一页复用同一套逻辑。
 */
import $ from 'jquery'
import { validateLogin, login, currentUser, type LoginInput } from '../auth'
import { flushNow } from '../xmlStore'

/** 表单元素选择器配置（独立页面使用默认值，首页传入去重后的选择器） */
export interface AuthFormOptions {
  alertSelector?: string
  toggleSelector?: string
  submitSelector?: string
  errorPrefix?: string
  redirect?: string
}

const HOME_URL = '/pages/home/index.html'

export function initLogin(options: AuthFormOptions = {}): void {
  const alertSelector = options.alertSelector ?? '#form-alert'
  const toggleSelector = options.toggleSelector ?? '#toggle-password'
  const submitSelector = options.submitSelector ?? '#submit-btn'
  const errorPrefix = options.errorPrefix ?? 'err'
  const redirect = options.redirect ?? HOME_URL

  const $alert = $(alertSelector)

  const loggedIn = currentUser()
  if (loggedIn) {
    $alert
      .removeClass('d-none alert-danger')
      .addClass('alert-info')
      .html(`你已登录为 <strong>${escapeHtml(loggedIn.username)}</strong>，可前往 <a href="${HOME_URL}">首页</a> 继续。`)
  }

  // 显示/隐藏密码
  $(toggleSelector).on('click', function () {
    const input = $('#login-password')
    const isPassword = input.attr('type') === 'password'
    input.attr('type', isPassword ? 'text' : 'password')
    $(this).html(`<i class="bi bi-${isPassword ? 'bi-eye-slash' : 'bi-eye'}"></i>`)
  })

  $('#login-form').on('submit', function (e) {
    e.preventDefault()
    const input: LoginInput = {
      account: String($('#login-account').val() ?? ''),
      password: String($('#login-password').val() ?? ''),
    }

    const errors = validateLogin(input)
    $('#login-form .field-error').text('')
    $alert.addClass('d-none').removeClass('alert-success alert-info alert-danger')

    if (Object.keys(errors).length > 0) {
      Object.entries(errors).forEach(([field, msg]) => {
        $(`#${errorPrefix}-${field}`).text(msg)
      })
      return
    }

    const user = login(input)
    if (!user) {
      $alert
        .removeClass('d-none')
        .addClass('alert-danger')
        .text('账号或密码错误，请重试。')
      return
    }

    $alert
      .removeClass('d-none')
      .addClass('alert-success')
      .html(`<i class="bi bi-check-circle me-1"></i>登录成功，欢迎回来 ${escapeHtml(user.username)}！`)
    $(submitSelector)
      .prop('disabled', true)
      .html('<span class="spinner-border spinner-border-sm me-2"></span>登录中')

    setTimeout(() => {
      // 先把登录态落盘再跳转：否则目标页 hydrate 时会被文件里的旧 current-user 覆盖回未登录
      void flushNow().finally(() => {
        window.location.href = redirect
      })
    }, 800)
  })

  $('#login-form input').on('input', function () {
    const id = $(this).attr('id') ?? ''
    const field = id.replace(/^login-/, '')
    if (field) $(`#${errorPrefix}-${field}`).text('')
  })
}

function escapeHtml(text: string): string {
  return $('<div>').text(text).html() ?? ''
}
