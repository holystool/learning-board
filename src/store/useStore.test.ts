import { beforeEach, describe, expect, it } from 'vitest'
import { useStore } from '@/store/useStore'
import {
  DATA_VERSION,
  DEFAULT_DIRECTIONS,
  DEFAULT_PLATFORMS,
  DEFAULT_PLATFORM_CATEGORIES,
  DEFAULT_TYPES,
} from '@/lib/constants'
import type { AppData, Resource, ResourceTypeDef, SyncState } from '@/types'

type Migration = (state: unknown, version: number) => AppData

const migrate = useStore.persist.getOptions().migrate as unknown as Migration

const emptySync: SyncState = {
  githubToken: '',
  gistId: '',
  autoSync: true,
  lastSyncedAt: null,
  dirty: false,
  lastError: null,
  syncing: false,
  remoteHash: null,
  remoteUpdatedAt: null,
  conflict: null,
}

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

function resetStore(): void {
  useStore.setState({
    version: DATA_VERSION,
    directions: DEFAULT_DIRECTIONS.map((d) => ({ ...d })),
    platforms: DEFAULT_PLATFORMS.map((p) => ({ ...p })),
    platformCategories: DEFAULT_PLATFORM_CATEGORIES.map((c) => ({ ...c })),
    types: DEFAULT_TYPES.map((t) => ({ ...t })),
    resources: [],
    hasSyncedBefore: false,
    sync: { ...emptySync },
  })
}

beforeEach(resetStore)

describe('persist migrate', () => {
  it('v0/v1 → v2：默认载体重建，自建载体保留并归入「其他」', () => {
    const out = migrate(
      {
        platforms: [
          { id: 'plat-pan', name: '网盘', order: 5 },
          { id: 'plat-weread', name: '微信读书', order: 1 },
          { id: 'plat-mine', name: '自建', order: 9 },
          { id: 'plat-mine-2', name: '自建二', order: 10, category: 'tool', scheme: 'mine://' },
        ],
        resources: [
          { id: 'r1', platformId: 'plat-pan' },
          { id: 'r2', platformId: 'plat-weread' },
          { id: 'r3', platformId: 'plat-mine' },
          { id: 'r4', platformId: 'plat-removed' },
        ],
      } as unknown as AppData,
      0,
    )

    expect(out.platforms.map((p) => p.id)).toEqual([
      ...DEFAULT_PLATFORMS.map((p) => p.id),
      'plat-mine',
      'plat-mine-2',
    ])

    const firstCustom = out.platforms.find((p) => p.id === 'plat-mine')
    expect(firstCustom).toMatchObject({
      category: 'other',
      scheme: '',
      order: DEFAULT_PLATFORMS.length,
    })
    const secondCustom = out.platforms.find((p) => p.id === 'plat-mine-2')
    expect(secondCustom).toMatchObject({
      category: 'tool',
      scheme: 'mine://',
      order: DEFAULT_PLATFORMS.length + 1,
    })

    // 指向被移除载体（网盘 / 未知 id）的资源改归「自定义」，其余保持不变
    expect(out.resources.map((r) => r.platformId)).toEqual([
      'plat-custom',
      'plat-weread',
      'plat-mine',
      'plat-custom',
    ])
  })

  it('v1 缺少 platforms / resources 时回落到默认载体与空资源', () => {
    const out = migrate({} as AppData, 1)

    expect(out.platforms.map((p) => p.id)).toEqual(DEFAULT_PLATFORMS.map((p) => p.id))
    expect(out.resources).toEqual([])
  })

  it('v2 → v4 不会重复执行 v0/v1 的载体重建', () => {
    const out = migrate(
      {
        platforms: [{ id: 'plat-pan', name: '网盘', order: 0 }],
        resources: [],
      } as unknown as AppData,
      2,
    )

    expect(out.platforms.map((p) => p.id)).toEqual(['plat-pan'])
  })

  it('v3 → v4：纠正千聊 / Coursera 的空协议与 http 协议', () => {
    const out = migrate(
      {
        platforms: [
          { id: 'plat-qianliao', name: '千聊', order: 0 },
          { id: 'plat-coursera', name: 'Coursera', order: 1, scheme: 'https://coursera.org' },
          { id: 'plat-paper', name: '纸质书', order: 2, scheme: '' },
          { id: 'plat-spotify', name: 'Spotify', order: 3, scheme: 'spotify://' },
        ],
        types: [DEFAULT_TYPES[0]],
        platformCategories: [DEFAULT_PLATFORM_CATEGORIES[0]],
      } as unknown as AppData,
      3,
    )

    expect(out.platforms.find((p) => p.id === 'plat-qianliao')?.scheme).toBe('qlchat://')
    expect(out.platforms.find((p) => p.id === 'plat-coursera')?.scheme).toBe('coursera-mobile://')
    expect(out.platforms.find((p) => p.id === 'plat-paper')?.scheme).toBe('')
    expect(out.platforms.find((p) => p.id === 'plat-spotify')?.scheme).toBe('spotify://')
  })

  it('v3 → v4：用户已自定义的协议不会被覆盖', () => {
    const out = migrate(
      {
        platforms: [
          { id: 'plat-qianliao', name: '千聊', order: 0, scheme: 'qlchat://custom' },
          { id: 'plat-coursera', name: 'Coursera', order: 1 },
        ],
      } as unknown as AppData,
      3,
    )

    expect(out.platforms[0].scheme).toBe('qlchat://custom')
    expect(out.platforms[1].scheme).toBe('coursera-mobile://')
  })

  it('v4 → v5：缺失或为空的类型 / 载体分类补默认数据', () => {
    const missing = migrate({ platforms: [] } as unknown as AppData, 4)
    expect(missing.types).toEqual(DEFAULT_TYPES)
    expect(missing.platformCategories).toEqual(DEFAULT_PLATFORM_CATEGORIES)

    const empty = migrate(
      { platforms: [], types: [], platformCategories: [] } as unknown as AppData,
      4,
    )
    expect(empty.types).toEqual(DEFAULT_TYPES)
    expect(empty.platformCategories).toEqual(DEFAULT_PLATFORM_CATEGORIES)
  })

  it('v4 → v5：已有的类型 / 载体分类原样保留', () => {
    const types: ResourceTypeDef[] = [
      { id: 'custom', label: '自定义', color: '#000', icon: 'book', order: 0 },
    ]
    const out = migrate(
      { platforms: [], types, platformCategories: [{ id: 'c', label: '分类', order: 0 }] } as unknown as AppData,
      4,
    )

    expect(out.types).toBe(types)
    expect(out.platformCategories).toEqual([{ id: 'c', label: '分类', order: 0 }])
  })

  it('已是当前版本时原样返回，不做任何补丁', () => {
    const persisted = { platforms: [] } as unknown as AppData
    const out = migrate(persisted, 5)

    expect(out).toBe(persisted)
    expect((out as unknown as { types?: unknown }).types).toBeUndefined()
  })
})

describe('normalize（经 importLocalData / applyRemoteData）', () => {
  it('补齐缺失的方向、载体、类型与分类，并统一版本号', () => {
    useStore.getState().importLocalData({
      version: 99,
      directions: undefined,
      platforms: undefined,
      platformCategories: undefined,
      types: undefined,
      resources: undefined,
    } as unknown as AppData)

    const s = useStore.getState()
    expect(s.version).toBe(DATA_VERSION)
    expect(s.directions).toEqual([])
    expect(s.platforms).toEqual([])
    expect(s.resources).toEqual([])
    expect(s.types).toEqual(DEFAULT_TYPES)
    expect(s.platformCategories).toEqual(DEFAULT_PLATFORM_CATEGORIES)
    expect(s.sync.dirty).toBe(true)
    expect(s.sync.lastError).toBeNull()
  })

  it('空数组视同缺失，非空数据原样保留', () => {
    const types: ResourceTypeDef[] = [
      { id: 'custom', label: '自定义', color: '#000', icon: 'book', order: 0 },
    ]
    const dirs = [{ id: 'd1', name: '方向', color: '#000', order: 0 }]
    const resources = [makeResource({ id: 'r1' })]

    useStore.getState().importLocalData({
      version: 2,
      directions: dirs,
      platforms: [],
      platformCategories: [],
      types,
      resources,
    } as unknown as AppData)

    const s = useStore.getState()
    expect(s.directions).toBe(dirs)
    expect(s.types).toBe(types)
    expect(s.resources).toBe(resources)
    // 空的载体分类回落到默认
    expect(s.platformCategories).toEqual(DEFAULT_PLATFORM_CATEGORIES)
  })

  it('applyRemoteData 采纳数据并清掉未同步 / 错误标记', () => {
    useStore.setState((s) => ({
      sync: { ...s.sync, dirty: true, lastError: '旧错误' },
    }))

    useStore.getState().applyRemoteData({
      version: 3,
      directions: [],
      platforms: [],
      platformCategories: [],
      types: [],
      resources: [makeResource({ id: 'r1' })],
    } as unknown as AppData)

    const s = useStore.getState()
    expect(s.version).toBe(DATA_VERSION)
    expect(s.types).toEqual(DEFAULT_TYPES)
    expect(s.resources.map((r) => r.id)).toEqual(['r1'])
    expect(s.hasSyncedBefore).toBe(true)
    expect(s.sync.dirty).toBe(false)
    expect(s.sync.lastError).toBeNull()
    expect(s.sync.syncing).toBe(false)
    expect(s.sync.lastSyncedAt).not.toBeNull()
  })
})

describe('mergeDuplicates', () => {
  it('合并去掉首尾空格后同名的方向，保留 order 最小的一条并迁移资源', () => {
    useStore.setState({
      directions: [
        { id: 'd-late', name: ' AI 学习 ', color: '#111', order: 5 },
        { id: 'd-early', name: 'AI 学习', color: '#222', order: 2 },
        { id: 'd-photo', name: '摄影', color: '#333', order: 9 },
      ],
      resources: [
        makeResource({ id: 'r1', directionId: 'd-late' }),
        makeResource({ id: 'r2', directionId: 'd-photo' }),
      ],
    })

    const result = useStore.getState().mergeDuplicates()

    expect(result).toEqual({ directions: 1, platforms: 0 })
    const dirs = useStore.getState().directions
    expect(dirs.map((d) => d.id)).toEqual(['d-early', 'd-photo'])
    // 保留下来的方向不改写原 order
    expect(dirs[0].order).toBe(2)
    const resources = useStore.getState().resources
    expect(resources.map((r) => r.directionId)).toEqual(['d-early', 'd-photo'])
    expect(useStore.getState().sync.dirty).toBe(true)
  })

  it('合并同名载体并迁移资源的 platformId', () => {
    useStore.setState({
      platforms: [
        { id: 'p-b', name: '微信读书', order: 2 },
        { id: 'p-a', name: ' 微信读书 ', order: 1 },
        { id: 'p-c', name: '纸质书', order: 3 },
      ],
      resources: [
        makeResource({ id: 'r1', platformId: 'p-b' }),
        makeResource({ id: 'r2', platformId: 'p-c' }),
      ],
    })

    const result = useStore.getState().mergeDuplicates()

    expect(result).toEqual({ directions: 0, platforms: 1 })
    expect(useStore.getState().platforms.map((p) => p.id)).toEqual(['p-a', 'p-c'])
    expect(useStore.getState().resources.map((r) => r.platformId)).toEqual(['p-a', 'p-c'])
  })

  it('方向与载体同时存在重复时分别计数', () => {
    useStore.setState({
      directions: [
        { id: 'd1', name: 'AI', color: '#111', order: 0 },
        { id: 'd2', name: 'AI', color: '#222', order: 1 },
      ],
      platforms: [
        { id: 'p1', name: '网页', order: 0 },
        { id: 'p2', name: '网页', order: 1 },
        { id: 'p3', name: '其他', order: 2 },
      ],
    })

    expect(useStore.getState().mergeDuplicates()).toEqual({ directions: 1, platforms: 1 })
    expect(useStore.getState().directions.map((d) => d.id)).toEqual(['d1'])
    expect(useStore.getState().platforms.map((p) => p.id)).toEqual(['p1', 'p3'])
  })

  it('没有重复时不做任何写入', () => {
    const dirsBefore = useStore.getState().directions
    const platsBefore = useStore.getState().platforms
    const resourcesBefore = useStore.getState().resources

    const result = useStore.getState().mergeDuplicates()

    expect(result).toEqual({ directions: 0, platforms: 0 })
    expect(useStore.getState().directions).toBe(dirsBefore)
    expect(useStore.getState().platforms).toBe(platsBefore)
    expect(useStore.getState().resources).toBe(resourcesBefore)
    expect(useStore.getState().sync.dirty).toBe(false)
  })

  it('名称大小写不同不算重复', () => {
    useStore.setState({
      directions: [
        { id: 'd1', name: 'AI', color: '#111', order: 0 },
        { id: 'd2', name: 'ai', color: '#222', order: 1 },
      ],
    })

    expect(useStore.getState().mergeDuplicates()).toEqual({ directions: 0, platforms: 0 })
    expect(useStore.getState().directions.map((d) => d.id)).toEqual(['d1', 'd2'])
  })
})

describe('moveDirection', () => {
  it('把方向移动到目标位置并重排 order', () => {
    useStore.setState({
      directions: [
        { id: 'd1', name: 'A', color: '#111', order: 0 },
        { id: 'd2', name: 'B', color: '#222', order: 1 },
        { id: 'd3', name: 'C', color: '#333', order: 2 },
      ],
    })

    useStore.getState().moveDirection('d3', 'd1')

    const dirs = useStore.getState().directions
    expect(dirs.map((d) => d.id)).toEqual(['d3', 'd1', 'd2'])
    expect(dirs.map((d) => d.order)).toEqual([0, 1, 2])
  })

  it('目标位置或原位置非法时保持原数组不变', () => {
    const before = useStore.getState().directions

    useStore.getState().moveDirection('d1', 'd1')
    expect(useStore.getState().directions).toBe(before)

    useStore.getState().moveDirection('not-exist', 'd1')
    expect(useStore.getState().directions).toBe(before)
  })
})
