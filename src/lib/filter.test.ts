import { describe, expect, it } from 'vitest'
import { filterResources, groupByType } from '@/lib/filter'
import type { Resource, ResourceTypeDef } from '@/types'

function makeResource(patch: Partial<Resource> & { id: string }): Resource {
  return {
    title: '',
    directionId: 'dir-ai',
    type: 'book',
    platformId: 'plat-paper',
    url: '',
    notes: '',
    pinned: false,
    completed: false,
    order: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...patch,
  }
}

const types: ResourceTypeDef[] = [
  { id: 'book', label: '书籍', color: '#000', icon: 'book', order: 0 },
  { id: 'video', label: '视频课', color: '#000', icon: 'video', order: 1 },
]

describe('filterResources', () => {
  it('默认返回全部资源并按 order 从新到旧排序，且不修改入参', () => {
    const input = [
      makeResource({ id: 'a', order: 1, title: 'A' }),
      makeResource({ id: 'b', order: 3, title: 'B' }),
      makeResource({ id: 'c', order: 2, title: 'C' }),
    ]

    const result = filterResources(input, 'all', 'all', '', false)

    expect(result.map((r) => r.id)).toEqual(['b', 'c', 'a'])
    expect(input.map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(result).not.toBe(input)
  })

  it('按方向筛选', () => {
    const input = [
      makeResource({ id: 'a', directionId: 'dir-ai' }),
      makeResource({ id: 'b', directionId: 'dir-photo' }),
    ]

    expect(filterResources(input, 'dir-photo', 'all', '', false).map((r) => r.id)).toEqual(['b'])
  })

  it('按类型筛选', () => {
    const input = [
      makeResource({ id: 'a', type: 'book' }),
      makeResource({ id: 'b', type: 'video' }),
    ]

    expect(filterResources(input, 'all', 'video', '', false).map((r) => r.id)).toEqual(['b'])
  })

  it('默认隐藏已完成，showCompleted 为 true 时包含', () => {
    const input = [
      makeResource({ id: 'a', completed: false, order: 1 }),
      makeResource({ id: 'b', completed: true, order: 2 }),
    ]

    expect(filterResources(input, 'all', 'all', '', false).map((r) => r.id)).toEqual(['a'])
    expect(filterResources(input, 'all', 'all', '', true).map((r) => r.id)).toEqual(['b', 'a'])
  })

  it('搜索标题或备注，忽略大小写与首尾空格', () => {
    const input = [
      makeResource({ id: 'a', title: 'Deep Learning', notes: '' }),
      makeResource({ id: 'b', title: '摄影构图', notes: '关于光圈的解释' }),
      makeResource({ id: 'c', title: '无关内容', notes: '' }),
    ]

    expect(filterResources(input, 'all', 'all', 'deep ', false).map((r) => r.id)).toEqual(['a'])
    expect(filterResources(input, 'all', 'all', '光圈', false).map((r) => r.id)).toEqual(['b'])
  })

  it('搜索词仅空白时视为未搜索', () => {
    const input = [makeResource({ id: 'a' })]

    expect(filterResources(input, 'all', 'all', '   ', false).map((r) => r.id)).toEqual(['a'])
  })

  it('多个条件叠加生效', () => {
    const input = [
      makeResource({ id: 'a', directionId: 'dir-ai', type: 'book', title: 'AI 书', order: 1 }),
      makeResource({ id: 'b', directionId: 'dir-ai', type: 'video', title: 'AI 课', order: 2 }),
      makeResource({
        id: 'c',
        directionId: 'dir-ai',
        type: 'book',
        title: 'AI 书二',
        order: 3,
        completed: true,
      }),
      makeResource({ id: 'd', directionId: 'dir-photo', type: 'book', title: 'AI 摄影', order: 4 }),
    ]

    const result = filterResources(input, 'dir-ai', 'book', 'AI', false)

    expect(result.map((r) => r.id)).toEqual(['a'])
  })
})

describe('groupByType', () => {
  it('按类型 order 分组，组内按 order 从新到旧，空分组被丢弃', () => {
    const input = [
      makeResource({ id: 'v1', type: 'video', order: 1 }),
      makeResource({ id: 'b1', type: 'book', order: 2 }),
      makeResource({ id: 'b2', type: 'book', order: 3 }),
    ]

    const groups = groupByType(input, [...types].reverse())

    expect(groups.map((g) => g.type)).toEqual(['book', 'video'])
    expect(groups[0]).toMatchObject({ label: '书籍' })
    expect(groups[0].items.map((r) => r.id)).toEqual(['b2', 'b1'])
    expect(groups[1].items.map((r) => r.id)).toEqual(['v1'])
  })

  it('类型已被删除的历史资源归入「未分类类型」并排在最后', () => {
    const input = [
      makeResource({ id: 'orphan-old', type: 'deleted-type', order: 1 }),
      makeResource({ id: 'orphan-new', type: 'deleted-type', order: 5 }),
      makeResource({ id: 'b1', type: 'book', order: 2 }),
    ]

    const groups = groupByType(input, types)

    expect(groups.map((g) => g.type)).toEqual(['book', 'unknown'])
    expect(groups[1].label).toBe('未分类类型')
    expect(groups[1].items.map((r) => r.id)).toEqual(['orphan-new', 'orphan-old'])
  })

  it('没有未知类型时不产生兜底分组', () => {
    const groups = groupByType([makeResource({ id: 'b1', type: 'book' })], types)

    expect(groups.some((g) => g.type === 'unknown')).toBe(false)
  })

  it('类型列表为空时，所有资源都进入兜底分组', () => {
    const groups = groupByType([makeResource({ id: 'b1', type: 'book' })], [])

    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ type: 'unknown', label: '未分类类型' })
  })
})
