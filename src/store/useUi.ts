import { create } from 'zustand'
import type { ResourceType } from '@/types'

interface UiState {
  /** 一级导航：'all' 或方向 id */
  directionId: 'all' | string
  /** 二级导航：'all' 或资源类型 */
  typeFilter: ResourceType | 'all'
  search: string
  /** 是否显示已完成（默认隐藏，作为筛选项） */
  showCompleted: boolean
  setDirectionId: (v: 'all' | string) => void
  setTypeFilter: (t: ResourceType | 'all') => void
  setSearch: (s: string) => void
  setShowCompleted: (v: boolean) => void
}

export const useUi = create<UiState>((set) => ({
  directionId: 'all',
  typeFilter: 'all',
  search: '',
  showCompleted: false,
  setDirectionId: (directionId) => set({ directionId }),
  setTypeFilter: (typeFilter) => set({ typeFilter }),
  setSearch: (search) => set({ search }),
  setShowCompleted: (showCompleted) => set({ showCompleted }),
}))
