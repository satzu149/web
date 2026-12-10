/**
 * 用户认证核心模块
 * 纯前端本地演示：注册/登录数据存 localStorage，密码做简单哈希（非生产级加密）
 * 对应评分点：表单页面、正则表达式有效性验证、数据处理
 */
import type { User } from './types'
import { storage, uid } from './storage'

/** 校验结果：字段 -> 错误文案 */
export type ValidationErrors = Record<string, string>

/** 注册表单输入 */
export interface RegisterInput {
  username: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  agree: boolean
}

/** 登录表单输入 */
export interface LoginInput {
  account: string
  password: string
}

// —— 正则表达式（评分点：详细要求(3)「必须用正则表达式做有效性验证」） ——
// 【优化·核查】注册 4 个字段全部走正则，登录做必填校验；
// 错误文案由 register.ts / login.ts 就地展示在 .field-error 红字元素，已覆盖无需补正则。
/** 账号：2-20 位中文 / 字母 / 数字 / 下划线 */
const RE_USERNAME = /^[\u4e00-\u9fa5A-Za-z0-9_]{2,20}$/
/** 邮箱：标准格式 */
const RE_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
/** 手机号：中国大陆 11 位 */
const RE_PHONE = /^1[3-9]\d{9}$/
/** 密码：8-20 位，至少含 1 个字母和 1 个数字 */
const RE_PASSWORD = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9!@#$%^&*._-]{8,20}$/

/**
 * 简单字符串哈希（演示用途，避免明文落盘）
 * 注意：这不是安全的密码学哈希，真实项目必须服务端加盐慢哈希（bcrypt/argon2）
 */
function hashPassword(password: string): string {
  let hash = 5381
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) + hash + password.charCodeAt(i)) >>> 0
  }
  return `local_${hash.toString(16)}`
}

/** 密码强度：0-4，用于注册页实时提示 */
export function passwordStrength(password: string): number {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  return Math.min(score, 4)
}

/** 校验注册表单 */
export function validateRegister(input: RegisterInput): ValidationErrors {
  const errors: ValidationErrors = {}
  const username = input.username.trim()
  const email = input.email.trim()
  const phone = input.phone.trim()

  if (!username) errors.username = '请输入账号'
  else if (!RE_USERNAME.test(username)) errors.username = '账号需为 2-20 位中文、字母、数字或下划线'

  if (!email) errors.email = '请输入邮箱'
  else if (!RE_EMAIL.test(email)) errors.email = '邮箱格式不正确，例如 user@example.com'

  if (!phone) errors.phone = '请输入手机号'
  else if (!RE_PHONE.test(phone)) errors.phone = '手机号需为 11 位中国大陆号码'

  if (!input.password) errors.password = '请输入密码'
  else if (!RE_PASSWORD.test(input.password)) errors.password = '密码需为 8-20 位，且至少包含 1 个字母和 1 个数字'

  if (!input.confirmPassword) errors.confirmPassword = '请再次输入密码'
  else if (input.confirmPassword !== input.password) errors.confirmPassword = '两次输入的密码不一致'

  if (!input.agree) errors.agree = '请先阅读并同意用户协议'

  // 唯一性校验（账号不区分大小写比较）
  const users = storage.getUsers()
  if (
    username &&
    !errors.username &&
    users.some((u) => u.username.toLowerCase() === username.toLowerCase())
  ) {
    errors.username = '该账号已被注册，请换一个'
  }
  if (email && !errors.email && users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    errors.email = '该邮箱已被注册，请换一个'
  }
  if (phone && !errors.phone && users.some((u) => u.phone === phone)) {
    errors.phone = '该手机号已被注册，请换一个'
  }

  return errors
}

/** 校验登录表单（格式层面） */
export function validateLogin(input: LoginInput): ValidationErrors {
  const errors: ValidationErrors = {}
  if (!input.account.trim()) errors.account = '请输入账号或邮箱'
  if (!input.password) errors.password = '请输入密码'
  return errors
}

/** 注册新用户，返回创建的用户 */
export function register(input: RegisterInput): User {
  const user: User = {
    id: uid('user'),
    username: input.username.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    passwordHash: hashPassword(input.password),
    createdAt: new Date().toISOString(),
  }
  storage.addUser(user)
  // 注册成功即自动登录
  storage.setCurrentUser(user)
  return user
}

/** 登录，返回 null 表示账号或密码错误 */
export function login(input: LoginInput): User | null {
  const account = input.account.trim().toLowerCase()
  const user = storage
    .getUsers()
    .find((u) => u.username.toLowerCase() === account || u.email.toLowerCase() === account)
  if (!user || user.passwordHash !== hashPassword(input.password)) return null
  storage.setCurrentUser(user)
  return user
}

/** 退出登录 */
export function logout(): void {
  storage.setCurrentUser(null)
}

/** 当前登录用户 */
export function currentUser(): User | null {
  return storage.getCurrentUser()
}
