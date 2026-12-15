/**
 * 打开资源链接：
 * - http(s) 链接 → 新标签页打开
 * - 其他自定义协议（notion://、weixin:// 等）→ 尝试唤起对应桌面/移动 App
 */
export function openUrl(url: string): void {
  if (!url) return
  const trimmed = url.trim()
  if (/^https?:\/\//i.test(trimmed)) {
    window.open(trimmed, '_blank', 'noopener,noreferrer')
    return
  }
  // 自定义协议：用 location 触发系统唤起（scheme 不会真正卸载当前页面）
  window.location.href = trimmed
}

export function isValidUrl(url: string): boolean {
  if (!url) return false
  const t = url.trim()
  // 允许 http(s)://…、App 自定义协议（weread://、notion://，路径可为空），
  // 以及 things:add、mailto: 这类不带 // 的 scheme 形式
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t)
}
