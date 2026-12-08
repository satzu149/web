/**
 * 站点入口页（登录 / 注册合一）
 * 复用登录、注册页的校验与提交逻辑，仅替换选择器以避免两个表单的 id 冲突。
 */
import { initLogin } from './login'
import { initRegister } from './register'

export function initAuth(): void {
  initLogin({
    alertSelector: '#login-alert',
    toggleSelector: '#toggle-login-password',
    submitSelector: '#login-submit-btn',
    errorPrefix: 'err-login',
  })
  initRegister({
    alertSelector: '#register-alert',
    toggleSelector: '#toggle-register-password',
    submitSelector: '#register-submit-btn',
    errorPrefix: 'err-reg',
  })
}
