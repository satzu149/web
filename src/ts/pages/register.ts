/**
 * 注册页：正则校验、密码强度提示、注册即登录
 * 支持传入选择器配置，供首页「登录 / 注册」合一页复用同一套逻辑。
 */
import $ from 'jquery'
import {
  validateRegister,
  register,
  passwordStrength,
  currentUser,
  type RegisterInput,
} from '../auth'
import type { AuthFormOptions } from './login'
import { flushNow } from '../xmlStore'

const STRENGTH_LABELS = ['很弱', '较弱', '一般', '较强', '很强']
const STRENGTH_COLORS = ['bg-secondary', 'bg-danger', 'bg-warning', 'bg-info', 'bg-success']
const HOME_URL = '/pages/home/index.html'

export function initRegister(options: AuthFormOptions = {}): void {
  const alertSelector = options.alertSelector ?? '#form-alert'
  const toggleSelector = options.toggleSelector ?? '#toggle-password'
  const submitSelector = options.submitSelector ?? '#submit-btn'
  const errorPrefix = options.errorPrefix ?? 'err'
  const redirect = options.redirect ?? HOME_URL

  const $alert = $(alertSelector)

  // 已登录用户直接提示
  const loggedIn = currentUser()
  if (loggedIn) {
    $alert
      .removeClass('d-none alert-danger')
      .addClass('alert-info')
      .html(`你已登录为 <strong>${escapeHtml(loggedIn.username)}</strong>，可前往 <a href="${HOME_URL}">首页</a> 继续。`)
  }

  // 密码强度实时反馈
  $('#reg-password').on('input', function () {
    const value = String($(this).val() ?? '')
    const score = passwordStrength(value)
    const bar = $('#strength-bar')
    bar
      .attr('class', `progress-bar ${STRENGTH_COLORS[score]}`)
      .css('width', value ? `${(score + 1) * 20}%` : '0%')
    $('#strength-text').text(value ? `密码强度：${STRENGTH_LABELS[score]}` : '密码强度')
  })

  // 显示/隐藏密码
  $(toggleSelector).on('click', function () {
    const input = $('#reg-password')
    const isPassword = input.attr('type') === 'password'
    input.attr('type', isPassword ? 'text' : 'password')
    $(this).html(`<i class="bi bi-${isPassword ? 'bi-eye-slash' : 'bi-eye'}"></i>`)
  })

  // 表单提交
  $('#register-form').on('submit', function (e) {
    e.preventDefault()
    const input: RegisterInput = {
      username: String($('#reg-username').val() ?? ''),
      email: String($('#reg-email').val() ?? ''),
      phone: String($('#reg-phone').val() ?? ''),
      password: String($('#reg-password').val() ?? ''),
      confirmPassword: String($('#reg-confirm').val() ?? ''),
      agree: $('#reg-agree').is(':checked'),
    }

    const errors = validateRegister(input)
    $('#register-form .field-error').text('')
    $alert.addClass('d-none').removeClass('alert-success alert-info alert-danger')

    if (Object.keys(errors).length > 0) {
      Object.entries(errors).forEach(([field, msg]) => {
        $(`#${errorPrefix}-${field}`).text(msg)
      })
      $alert.removeClass('d-none').addClass('alert-danger').text('请检查标红的输入项后再提交。')
      return
    }

    register(input)

    // 动画反馈后跳转
    $alert
      .removeClass('d-none')
      .addClass('alert-success')
      .html('<i class="bi bi-check-circle me-1"></i>注册成功，已自动登录，正在跳转到首页…')
    $(submitSelector)
      .prop('disabled', true)
      .html('<span class="spinner-border spinner-border-sm me-2"></span>注册中')

    setTimeout(() => {
      // 先把新账号与登录态落盘再跳转，避免刷新/跳页后回落成未登录
      void flushNow().finally(() => {
        window.location.href = redirect
      })
    }, 900)
  })

  // 实时清除当前字段错误
  $('#register-form input').on('input change', function () {
    const id = $(this).attr('id') ?? ''
    const field = id.replace(/^reg-/, '')
    const errorField = field === 'confirm' ? 'confirmPassword' : field
    if (errorField) $(`#${errorPrefix}-${errorField}`).text('')
  })
}

/** 简单 HTML 转义，防止用户名破坏页面结构 */
function escapeHtml(text: string): string {
  return $('<div>').text(text).html() ?? ''
}
