/**
 * 轻量 Hash 路由
 * 原生实现页面内视图切换，模拟前端框架的路由交互能力
 */
export type RouteHandler = (hash: string) => void

/** 创建路由：根据 location.hash 分发到对应处理函数 */
export function createRouter(handlers: Record<string, RouteHandler>, defaultKey = 'default'): void {
  const dispatch = (): void => {
    const hash = location.hash.replace(/^#\/?/, '') || defaultKey
    const handler = handlers[hash] ?? handlers[defaultKey]
    handler?.(hash)
  }
  window.addEventListener('hashchange', dispatch)
  dispatch()
}

/** 导航到指定 hash */
export function navigate(hash: string): void {
  location.hash = hash
}

/** 读取当前 hash */
export function currentHash(): string {
  return location.hash.replace(/^#\/?/, '')
}
