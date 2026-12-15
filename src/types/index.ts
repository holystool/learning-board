/** 资源类型 id（由用户在「类型管理」中自定义） */
export type ResourceType = string

/** 可编辑的资源类型 */
export interface ResourceTypeDef {
  id: string
  label: string
  color: string
  /** 图标 key，取值见 TYPE_ICON_CHOICES */
  icon: string
  order: number
}

/** 载体分类（可在「载体」管理中增删改） */
export interface PlatformCategory {
  id: string
  label: string
  order: number
}

export interface Direction {
  id: string
  name: string
  color: string
  order: number
}

export interface Platform {
  id: string
  name: string
  color?: string
  order: number
  /** 分类 id，对应 platformCategories，用于分组展示 */
  category?: string
  /** 选中该载体时自动填入链接框的 App scheme 或官网地址；空串表示无需链接（如纸质书） */
  scheme?: string
}

export interface Resource {
  id: string
  title: string
  directionId: string
  type: ResourceType
  platformId: string
  url: string
  cover?: string
  /** 卡片底色（十六进制），未设置则用默认白/深灰 */
  bg?: string
  notes: string
  pinned: boolean
  completed: boolean
  completedAt?: string
  order: number
  createdAt: string
  updatedAt: string
}

/** 同步到 Gist 的完整数据包 */
export interface AppData {
  version: number
  directions: Direction[]
  platforms: Platform[]
  platformCategories: PlatformCategory[]
  types: ResourceTypeDef[]
  resources: Resource[]
}

/** 仅存本地、不上云的状态 */
export interface SyncState {
  githubToken: string
  gistId: string
  autoSync: boolean
  lastSyncedAt: string | null
  dirty: boolean
  lastError: string | null
  syncing: boolean
}
