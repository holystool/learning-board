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

/** 本地与云端的资源级差异，用于说明冲突里哪边会丢什么 */
export interface SyncDiff {
  localCount: number
  remoteCount: number
  /** 仅本地有（推送会把它们加进云端） */
  localOnly: number
  /** 仅云端有（推送会让它们从云端消失） */
  remoteOnly: number
  /** 两边都有但内容不同（只会保留一份） */
  changed: number
}

/** 待用户裁决的同步冲突：云端在本地基线之后被改过，且本地也有未推送的更改 */
export interface SyncConflict {
  /** 冲突判定时拉到的云端快照，供「保留云端」直接使用 */
  remote: AppData
  remoteHash: string
  /** GitHub 记录的云端更新时间 */
  remoteUpdatedAt: string
  /** 本地检测到冲突的时间 */
  detectedAt: string
  diff: SyncDiff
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
  /** 上次成功同步时云端内容的指纹，用于判断云端是否被别的设备改过；null 表示还没有基线 */
  remoteHash: string | null
  /** 上次成功同步时云端 gist 的 updated_at */
  remoteUpdatedAt: string | null
  /** 待用户处理的冲突，只在内存中（不写入 localStorage），启动时会重新检测 */
  conflict: SyncConflict | null
}
