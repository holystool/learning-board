import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AppData,
  Direction,
  Platform,
  PlatformCategory,
  Resource,
  ResourceType,
  ResourceTypeDef,
  SyncState,
} from '@/types'
import {
  DATA_VERSION,
  DEFAULT_DIRECTIONS,
  DEFAULT_PLATFORMS,
  DEFAULT_PLATFORM_CATEGORIES,
  DEFAULT_TYPES,
  STORAGE_KEY,
} from '@/lib/constants'
import { nowISO, uid } from '@/lib/utils'

export interface ResourceInput {
  title: string
  directionId: string
  type: ResourceType
  platformId: string
  url: string
  cover?: string
  bg?: string
  notes?: string
  pinned?: boolean
}

interface StoreState extends AppData {
  sync: SyncState
  hasSyncedBefore: boolean

  // resources
  addResource: (input: ResourceInput) => Resource
  updateResource: (id: string, patch: Partial<Resource>) => void
  deleteResource: (id: string) => void
  togglePin: (id: string) => void
  toggleComplete: (id: string) => void

  // directions
  addDirection: (name: string, color: string) => Direction
  updateDirection: (id: string, patch: Partial<Direction>) => void
  deleteDirection: (id: string) => boolean

  // platforms
  addPlatform: (name: string, color?: string, category?: string) => Platform
  updatePlatform: (id: string, patch: Partial<Platform>) => void
  deletePlatform: (id: string) => boolean
  movePlatform: (id: string, targetId: string) => void

  // platform categories
  addPlatformCategory: (label: string) => PlatformCategory
  updatePlatformCategory: (id: string, patch: Partial<PlatformCategory>) => void
  deletePlatformCategory: (id: string) => boolean
  movePlatformCategory: (id: string, targetId: string) => void

  // types
  addType: (label: string, color: string, icon: string) => ResourceTypeDef
  updateType: (id: string, patch: Partial<ResourceTypeDef>) => void
  deleteType: (id: string) => boolean
  moveType: (id: string, targetId: string) => void

  moveDirection: (id: string, targetId: string) => void

  /** 合并名称完全相同的方向与载体，资源自动归并 */
  mergeDuplicates: () => { directions: number; platforms: number }

  // data
  getData: () => AppData
  applyRemoteData: (data: AppData) => void
  importLocalData: (data: AppData) => void
  mergeData: (data: AppData) => void

  // sync state
  markDirty: () => void
  setSyncing: (v: boolean) => void
  setLastSynced: (iso: string) => void
  setError: (msg: string | null) => void
  setAuth: (token: string, gistId: string) => void
  setAutoSync: (v: boolean) => void
  repairDefaults: () => void
  clearToken: () => void
  clearAuth: () => void
}

const initialSync: SyncState = {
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

/** 把 id 移到 targetId 的位置，重排 order */
function moveInArray<T extends { id: string; order: number }>(
  list: T[],
  id: string,
  targetId: string,
): T[] {
  const sorted = [...list].sort((a, b) => a.order - b.order)
  const from = sorted.findIndex((x) => x.id === id)
  const to = sorted.findIndex((x) => x.id === targetId)
  if (from < 0 || to < 0 || from === to) return list
  const [item] = sorted.splice(from, 1)
  sorted.splice(to, 0, item)
  return sorted.map((x, i) => ({ ...x, order: i }))
}

/** 补齐旧数据缺失的类型 / 载体分类 */
function normalize(data: AppData): AppData {
  return {
    version: DATA_VERSION,
    directions: data.directions ?? [],
    platforms: data.platforms ?? [],
    platformCategories:
      data.platformCategories?.length
        ? data.platformCategories
        : DEFAULT_PLATFORM_CATEGORIES.map((c) => ({ ...c })),
    types: data.types?.length ? data.types : DEFAULT_TYPES.map((t) => ({ ...t })),
    resources: data.resources ?? [],
  }
}

function seed(): AppData {
  return {
    version: DATA_VERSION,
    directions: DEFAULT_DIRECTIONS.map((d) => ({ ...d })),
    platforms: DEFAULT_PLATFORMS.map((p) => ({ ...p })),
    platformCategories: DEFAULT_PLATFORM_CATEGORIES.map((c) => ({ ...c })),
    types: DEFAULT_TYPES.map((t) => ({ ...t })),
    resources: [],
  }
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...seed(),
      sync: initialSync,
      hasSyncedBefore: false,

      addResource: (input) => {
        const r: Resource = {
          id: uid(),
          title: input.title.trim(),
          directionId: input.directionId,
          type: input.type,
          platformId: input.platformId,
          url: input.url.trim(),
          cover: input.cover?.trim() || undefined,
          bg: input.bg?.trim() || undefined,
          notes: input.notes?.trim() ?? '',
          pinned: input.pinned ?? false,
          completed: false,
          order: Date.now(),
          createdAt: nowISO(),
          updatedAt: nowISO(),
        }
        set((s) => ({ resources: [r, ...s.resources] }))
        get().markDirty()
        return r
      },

      updateResource: (id, patch) => {
        set((s) => ({
          resources: s.resources.map((r) =>
            r.id === id ? { ...r, ...patch, updatedAt: nowISO() } : r,
          ),
        }))
        get().markDirty()
      },

      deleteResource: (id) => {
        set((s) => ({ resources: s.resources.filter((r) => r.id !== id) }))
        get().markDirty()
      },

      togglePin: (id) => {
        set((s) => ({
          resources: s.resources.map((r) =>
            r.id === id
              ? { ...r, pinned: !r.pinned, completed: r.pinned ? r.completed : false, updatedAt: nowISO() }
              : r,
          ),
        }))
        get().markDirty()
      },

      toggleComplete: (id) => {
        set((s) => ({
          resources: s.resources.map((r) => {
            if (r.id !== id) return r
            const completed = !r.completed
            return {
              ...r,
              completed,
              pinned: completed ? false : r.pinned,
              completedAt: completed ? nowISO() : undefined,
              updatedAt: nowISO(),
            }
          }),
        }))
        get().markDirty()
      },

      addDirection: (name, color) => {
        const order = get().directions.length
        const d: Direction = { id: uid(), name: name.trim(), color, order }
        set((s) => ({ directions: [...s.directions, d] }))
        get().markDirty()
        return d
      },
      updateDirection: (id, patch) => {
        set((s) => ({
          directions: s.directions.map((d) => (d.id === id ? { ...d, ...patch } : d)),
        }))
        get().markDirty()
      },
      deleteDirection: (id) => {
        if (get().resources.some((r) => r.directionId === id)) return false
        set((s) => ({ directions: s.directions.filter((d) => d.id !== id) }))
        get().markDirty()
        return true
      },

      addPlatform: (name, color, category) => {
        const s = get()
        const order = s.platforms.length
        const firstCat = [...s.platformCategories].sort((a, b) => a.order - b.order)[0]?.id
        const p: Platform = {
          id: uid(),
          name: name.trim(),
          color,
          order,
          category: category ?? firstCat ?? 'other',
          scheme: '',
        }
        set((st) => ({ platforms: [...st.platforms, p] }))
        get().markDirty()
        return p
      },
      updatePlatform: (id, patch) => {
        set((s) => ({
          platforms: s.platforms.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }))
        get().markDirty()
      },
      deletePlatform: (id) => {
        if (get().resources.some((r) => r.platformId === id)) return false
        set((s) => ({ platforms: s.platforms.filter((p) => p.id !== id) }))
        get().markDirty()
        return true
      },
      movePlatform: (id, targetId) => {
        set((s) => ({ platforms: moveInArray(s.platforms, id, targetId) }))
        get().markDirty()
      },

      addPlatformCategory: (label) => {
        const c: PlatformCategory = {
          id: uid(),
          label: label.trim(),
          order: get().platformCategories.length,
        }
        set((s) => ({ platformCategories: [...s.platformCategories, c] }))
        get().markDirty()
        return c
      },
      updatePlatformCategory: (id, patch) => {
        set((s) => ({
          platformCategories: s.platformCategories.map((c) =>
            c.id === id ? { ...c, ...patch } : c,
          ),
        }))
        get().markDirty()
      },
      deletePlatformCategory: (id) => {
        const rest = get()
          .platformCategories.filter((c) => c.id !== id)
          .sort((a, b) => a.order - b.order)
        const fallback = rest[0]?.id
        set((s) => ({
          platformCategories: rest.map((c, i) => ({ ...c, order: i })),
          // 该分类下的载体自动归入剩下的第一个分类
          platforms: s.platforms.map((p) =>
            p.category === id ? { ...p, category: fallback } : p,
          ),
        }))
        get().markDirty()
        return true
      },
      movePlatformCategory: (id, targetId) => {
        set((s) => ({
          platformCategories: moveInArray(s.platformCategories, id, targetId),
        }))
        get().markDirty()
      },

      addType: (label, color, icon) => {
        const t: ResourceTypeDef = {
          id: uid(),
          label: label.trim(),
          color,
          icon,
          order: get().types.length,
        }
        set((s) => ({ types: [...s.types, t] }))
        get().markDirty()
        return t
      },
      updateType: (id, patch) => {
        set((s) => ({ types: s.types.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
        get().markDirty()
      },
      deleteType: (id) => {
        if (get().resources.some((r) => r.type === id)) return false
        set((s) => ({ types: s.types.filter((t) => t.id !== id) }))
        get().markDirty()
        return true
      },
      moveType: (id, targetId) => {
        set((s) => ({ types: moveInArray(s.types, id, targetId) }))
        get().markDirty()
      },

      moveDirection: (id, targetId) => {
        set((s) => ({ directions: moveInArray(s.directions, id, targetId) }))
        get().markDirty()
      },

      mergeDuplicates: () => {
        const dirKeep = new Map<string, string>()
        const dirMap = new Map<string, string>()
        const dirs: Direction[] = []
        let dirDup = 0
        for (const d of [...get().directions].sort((a, b) => a.order - b.order)) {
          const key = d.name.trim()
          const exist = dirKeep.get(key)
          if (exist) {
            dirMap.set(d.id, exist)
            dirDup++
          } else {
            dirKeep.set(key, d.id)
            dirs.push(d)
          }
        }

        const platKeep = new Map<string, string>()
        const platMap = new Map<string, string>()
        const plats: Platform[] = []
        let platDup = 0
        for (const p of [...get().platforms].sort((a, b) => a.order - b.order)) {
          const key = p.name.trim()
          const exist = platKeep.get(key)
          if (exist) {
            platMap.set(p.id, exist)
            platDup++
          } else {
            platKeep.set(key, p.id)
            plats.push(p)
          }
        }

        if (!dirDup && !platDup) return { directions: 0, platforms: 0 }

        const resources = get().resources.map((r) => ({
          ...r,
          directionId: dirMap.get(r.directionId) ?? r.directionId,
          platformId: platMap.get(r.platformId) ?? r.platformId,
        }))
        set({ directions: dirs, platforms: plats, resources })
        get().markDirty()
        return { directions: dirDup, platforms: platDup }
      },

      getData: () => {
        const { directions, platforms, platformCategories, types, resources } = get()
        return {
          version: DATA_VERSION,
          directions,
          platforms,
          platformCategories,
          types,
          resources,
        }
      },

      applyRemoteData: (data) => {
        const next = normalize(data)
        set({
          ...next,
          sync: { ...get().sync, dirty: false, lastError: null, lastSyncedAt: nowISO(), syncing: false },
          hasSyncedBefore: true,
        })
      },

      importLocalData: (data) => {
        const next = normalize(data)
        set({
          ...next,
          sync: { ...get().sync, dirty: true, lastError: null },
        })
      },

      mergeData: (data) => {
        const next = normalize(data)
        set((s) => {
          const dirMap = new Map(s.directions.map((d) => [d.id, d]))
          next.directions.forEach((d) => dirMap.set(d.id, d))
          const platMap = new Map(s.platforms.map((p) => [p.id, p]))
          next.platforms.forEach((p) => platMap.set(p.id, p))
          const catMap = new Map(s.platformCategories.map((c) => [c.id, c]))
          next.platformCategories.forEach((c) => catMap.set(c.id, c))
          const typeMap = new Map(s.types.map((t) => [t.id, t]))
          next.types.forEach((t) => typeMap.set(t.id, t))
          const resMap = new Map(s.resources.map((r) => [r.id, r]))
          next.resources.forEach((r) => resMap.set(r.id, r))
          return {
            directions: [...dirMap.values()],
            platforms: [...platMap.values()],
            platformCategories: [...catMap.values()],
            types: [...typeMap.values()],
            resources: [...resMap.values()],
          }
        })
        get().markDirty()
      },

      markDirty: () =>
        set((s) => ({ sync: { ...s.sync, dirty: true, lastError: null } })),

      setSyncing: (v) => set((s) => ({ sync: { ...s.sync, syncing: v } })),
      setLastSynced: (iso) => set((s) => ({ sync: { ...s.sync, lastSyncedAt: iso } })),
      setError: (msg) => set((s) => ({ sync: { ...s.sync, lastError: msg } })),
      setAuth: (token, gistId) =>
        set((s) => ({ sync: { ...s.sync, githubToken: token, gistId } })),
      setAutoSync: (v) => set((s) => ({ sync: { ...s.sync, autoSync: v } })),

      /**
       * 启动时自愈：修正内置载体里写错的 App 协议。
       * 只处理仍为旧值（空或 http 开头）的项，用户自定义过的不会被覆盖。
       */
      repairDefaults: () => {
        const s = get()
        const schemeFix: Record<string, string> = {
          'plat-qianliao': 'qlchat://',
          'plat-coursera': 'coursera-mobile://',
        }
        let changed = false
        const platforms = (s.platforms ?? []).map((p) => {
          const next = schemeFix[p.id]
          if (!next) return p
          const stale = !p.scheme || p.scheme.startsWith('http')
          if (stale && p.scheme !== next) {
            changed = true
            return { ...p, scheme: next }
          }
          return p
        })
        // 老数据可能没有类型 / 载体分类，启动时补齐
        const types = Array.isArray(s.types) && s.types.length
          ? s.types
          : DEFAULT_TYPES.map((t) => ({ ...t }))
        const platformCategories =
          Array.isArray(s.platformCategories) && s.platformCategories.length
            ? s.platformCategories
            : DEFAULT_PLATFORM_CATEGORIES.map((c) => ({ ...c }))
        if (types !== s.types || platformCategories !== s.platformCategories) changed = true
        if (!changed) return
        set({ platforms, types, platformCategories })
        get().markDirty()
      },
      clearToken: () =>
        set((s) => ({ sync: { ...s.sync, githubToken: '', lastError: null } })),
      clearAuth: () =>
        set((s) => ({
          sync: { ...s.sync, githubToken: '', gistId: '', dirty: false, lastError: null },
        })),
    }),
    {
      name: STORAGE_KEY,
      version: 5,
      // 冲突快照只在内存中保留，启动时会重新对比云端，不写进 localStorage
      partialize: (state) => ({ ...state, sync: { ...state.sync, conflict: null } }),
      migrate: (persisted, version) => {
        const state = persisted as StoreState
        if (version < 2) {
          // v0/v1 → v2：平台改为「载体」，引入分类与 scheme，移除「网盘」
          const oldDefaultIds = [
            'plat-weread', 'plat-dedao', 'plat-bilibili', 'plat-youtube',
            'plat-spotify', 'plat-pan', 'plat-instagram', 'plat-substack', 'plat-notion',
          ]
          const newIds = new Set(DEFAULT_PLATFORMS.map((p) => p.id))
          // 保留用户自建平台，统一归入「其他」
          const custom = (state.platforms ?? [])
            .filter((p) => !oldDefaultIds.includes(p.id) && !newIds.has(p.id))
            .map((p, i) => ({
              ...p,
              category: p.category ?? 'other',
              scheme: p.scheme ?? '',
              order: DEFAULT_PLATFORMS.length + i,
            }))
          const keptCustomIds = new Set(custom.map((p) => p.id))
          state.platforms = [...DEFAULT_PLATFORMS.map((p) => ({ ...p })), ...custom]
          // 指向已移除载体（如「网盘」plat-pan）的资源归入「自定义」
          state.resources = (state.resources ?? []).map((r) =>
            newIds.has(r.platformId) || keptCustomIds.has(r.platformId)
              ? r
              : { ...r, platformId: 'plat-custom' },
          )
        }
        if (version < 4) {
          // v3 → v4：修正千聊、Coursera 的 App 协议
          // 只要不是目标值、且仍是空值或 http 开头（说明没被用户改成自定义协议），就纠正
          const schemeFix: Record<string, string> = {
            'plat-qianliao': 'qlchat://',
            'plat-coursera': 'coursera-mobile://',
          }
          state.platforms = (state.platforms ?? []).map((p) => {
            const next = schemeFix[p.id]
            if (!next) return p
            const stale = !p.scheme || p.scheme === '' || p.scheme.startsWith('http')
            return stale ? { ...p, scheme: next } : p
          })
        }
        if (version < 5) {
          // v4 → v5：资源类型与载体分类变为可编辑数据
          if (!Array.isArray(state.types) || !state.types.length) {
            state.types = DEFAULT_TYPES.map((t) => ({ ...t }))
          }
          if (!Array.isArray(state.platformCategories) || !state.platformCategories.length) {
            state.platformCategories = DEFAULT_PLATFORM_CATEGORIES.map((c) => ({ ...c }))
          }
        }
        return state
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          // 重启后同步中标记复位
          state.setSyncing(false)
        }
      },
    },
  ),
)
