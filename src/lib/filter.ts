import type { Resource, ResourceType, ResourceTypeDef } from '@/types'

function byNewest(a: Resource, b: Resource): number {
  return b.order - a.order
}

/** 按方向、类型、搜索、是否含已完成筛选资源（结果按最新排序） */
export function filterResources(
  resources: Resource[],
  directionId: 'all' | string,
  typeFilter: ResourceType | 'all',
  search: string,
  showCompleted: boolean,
): Resource[] {
  let list = resources
  if (directionId !== 'all') list = list.filter((r) => r.directionId === directionId)
  if (typeFilter !== 'all') list = list.filter((r) => r.type === typeFilter)
  if (!showCompleted) list = list.filter((r) => !r.completed)

  const q = search.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (r) => r.title.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q),
    )
  }
  return [...list].sort(byNewest)
}

/** 按资源类型分组，顺序与「类型管理」中的排序一致 */
export function groupByType(
  resources: Resource[],
  types: ResourceTypeDef[],
): { type: ResourceType; label: string; items: Resource[] }[] {
  const ordered = [...types].sort((a, b) => a.order - b.order)
  const groups = ordered.map((t) => ({
    type: t.id,
    label: t.label,
    items: resources.filter((r) => r.type === t.id).sort(byNewest),
  }))

  // 类型已被删除的历史资源兜底
  const known = new Set(ordered.map((t) => t.id))
  const orphans = resources.filter((r) => !known.has(r.type)).sort(byNewest)
  if (orphans.length) groups.push({ type: 'unknown', label: '未分类类型', items: orphans })

  return groups.filter((g) => g.items.length > 0)
}
