import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cn, formatRelative, uid } from '@/lib/utils'

describe('cn', () => {
  it('拼接有效 class 并过滤假值', () => {
    expect(cn('a', false, undefined, null, '', 'b')).toBe('a b')
  })

  it('全部为空时返回空串', () => {
    expect(cn()).toBe('')
  })
})

describe('formatRelative', () => {
  const now = new Date('2026-01-01T00:00:00.000Z').getTime()
  const ago = (ms: number) => new Date(now - ms).toISOString()
  const MINUTE = 60 * 1000
  const HOUR = 60 * MINUTE
  const DAY = 24 * HOUR

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('空值显示「从未」', () => {
    expect(formatRelative(null)).toBe('从未')
    expect(formatRelative(undefined)).toBe('从未')
  })

  it('不足 1 分钟显示「刚刚」', () => {
    expect(formatRelative(ago(30 * 1000))).toBe('刚刚')
  })

  it('按分钟 / 小时 / 天分级显示', () => {
    expect(formatRelative(ago(5 * MINUTE))).toBe('5 分钟前')
    expect(formatRelative(ago(59 * MINUTE))).toBe('59 分钟前')
    expect(formatRelative(ago(2 * HOUR))).toBe('2 小时前')
    expect(formatRelative(ago(23 * HOUR))).toBe('23 小时前')
    expect(formatRelative(ago(3 * DAY))).toBe('3 天前')
    expect(formatRelative(ago(29 * DAY))).toBe('29 天前')
  })

  it('满 30 天改为日期显示', () => {
    expect(formatRelative(ago(30 * DAY))).toBe(new Date(now - 30 * DAY).toLocaleDateString('zh-CN'))
  })
})

describe('uid', () => {
  it('生成互不重复的 id', () => {
    const ids = new Set(Array.from({ length: 50 }, () => uid()))

    expect(ids.size).toBe(50)
  })
})
