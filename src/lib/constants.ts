import type {
  Direction,
  Platform,
  PlatformCategory,
  ResourceTypeDef,
} from '@/types'

export const DATA_VERSION = 1

/**
 * Gist 文件名，保留改名前的取值。
 * 改动会导致已同步的历史 Gist 读不到，请勿修改。
 */
export const GIST_FILENAME = 'learning-data.json'

/**
 * 本地持久化 key，保留改名前的取值。
 * 改动会导致历史 localStorage 数据读不到，请勿修改。
 */
export const STORAGE_KEY = 'learning-system'

/** 预置资源类型（可在「类型管理」中改名、换色、换图标、增删、拖动排序） */
export const DEFAULT_TYPES: ResourceTypeDef[] = [
  { id: 'book', label: '书籍', color: '#6366f1', icon: 'book', order: 0 },
  { id: 'video', label: '视频课', color: '#f59e0b', icon: 'video', order: 1 },
  { id: 'audio', label: '音频课', color: '#10b981', icon: 'audio', order: 2 },
  { id: 'fragment', label: '碎片化', color: '#ec4899', icon: 'fragment', order: 3 },
]

/** 载体分类（可在「载体」管理中增删、改名、拖动排序） */
export const DEFAULT_PLATFORM_CATEGORIES: PlatformCategory[] = [
  { id: 'physical', label: '实体', order: 0 },
  { id: 'reading', label: '阅读与出版', order: 1 },
  { id: 'course', label: '课程与视频', order: 2 },
  { id: 'audio', label: '音频与播客', order: 3 },
  { id: 'storage', label: '网盘与存储', order: 4 },
  { id: 'social', label: '订阅与社交', order: 5 },
  { id: 'tool', label: '笔记与工具', order: 6 },
  { id: 'other', label: '其他', order: 7 },
]

/** 首次启动时的预置方向 */
export const DEFAULT_DIRECTIONS: Direction[] = [
  { id: 'dir-ai', name: 'AI 学习', color: '#6366f1', order: 0 },
  { id: 'dir-photo', name: '摄影', color: '#f59e0b', order: 1 },
  { id: 'dir-mind', name: '正念', color: '#10b981', order: 2 },
  { id: 'dir-art', name: '艺术', color: '#ec4899', order: 3 },
]

/**
 * 预置载体。
 * scheme：选中后自动填入链接框。已知 App 用自定义协议（weread:// 等），
 * 无可靠协议的给官网地址，纸质书/极空间/自定义留空。
 */
export const DEFAULT_PLATFORMS: Platform[] = [
  // 实体
  { id: 'plat-paper', name: '纸质书', color: '#a16207', order: 0, category: 'physical', scheme: '' },
  // 阅读与出版
  { id: 'plat-weread', name: '微信读书', color: '#07c160', order: 1, category: 'reading', scheme: 'weread://' },
  { id: 'plat-dedao', name: '得到', color: '#1a1a1a', order: 2, category: 'reading', scheme: 'dedao://' },
  { id: 'plat-vistopia', name: '看理想', color: '#b45309', order: 3, category: 'reading', scheme: 'vistopia://' },
  { id: 'plat-zhongdu', name: '三联中读', color: '#0f766e', order: 4, category: 'reading', scheme: 'https://www.zsread.com' },
  // 课程与视频
  { id: 'plat-bilibili', name: '哔哩哔哩', color: '#fb7299', order: 5, category: 'course', scheme: 'bilibili://' },
  { id: 'plat-youtube', name: 'YouTube', color: '#ff0000', order: 6, category: 'course', scheme: 'youtube://' },
  { id: 'plat-open163', name: '网易公开课', color: '#dc2626', order: 7, category: 'course', scheme: 'https://open.163.com' },
  { id: 'plat-coursera', name: 'Coursera', color: '#0056d2', order: 8, category: 'course', scheme: 'coursera-mobile://' },
  { id: 'plat-qianliao', name: '千聊', color: '#f97316', order: 9, category: 'course', scheme: 'qlchat://' },
  // 音频与播客
  { id: 'plat-spotify', name: 'Spotify', color: '#1db954', order: 10, category: 'audio', scheme: 'spotify://' },
  // 网盘与存储
  { id: 'plat-alipan', name: '阿里云盘', color: '#637dff', order: 11, category: 'storage', scheme: 'alipan://' },
  { id: 'plat-baiduyun', name: '百度网盘', color: '#2932e1', order: 12, category: 'storage', scheme: 'baiduyun://' },
  { id: 'plat-quark', name: '夸克云盘', color: '#7c3aed', order: 13, category: 'storage', scheme: 'quark://' },
  { id: 'plat-zspace', name: '极空间', color: '#0ea5e9', order: 14, category: 'storage', scheme: '' },
  // 订阅与社交
  { id: 'plat-instagram', name: 'Instagram', color: '#e1306c', order: 15, category: 'social', scheme: 'instagram://' },
  { id: 'plat-substack', name: 'Substack', color: '#ff6719', order: 16, category: 'social', scheme: 'https://substack.com' },
  // 笔记与工具
  { id: 'plat-notion', name: 'Notion', color: '#37352f', order: 17, category: 'tool', scheme: 'notion://' },
  // 其他
  { id: 'plat-web', name: '网页', color: '#64748b', order: 18, category: 'other', scheme: 'https://' },
  { id: 'plat-custom', name: '自定义', color: '#94a3b8', order: 19, category: 'other', scheme: '' },
]
