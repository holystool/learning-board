import {
  BookOpen,
  PlayCircle,
  Headphones,
  Newspaper,
  GraduationCap,
  PenLine,
  Film,
  Music,
  Globe,
  Lightbulb,
  Camera,
  Tag,
  type LucideIcon,
} from 'lucide-react'

/** 类型可选的图标 */
export const TYPE_ICON_CHOICES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'book', label: '书籍', icon: BookOpen },
  { key: 'video', label: '视频', icon: PlayCircle },
  { key: 'audio', label: '音频', icon: Headphones },
  { key: 'fragment', label: '碎片', icon: Newspaper },
  { key: 'course', label: '课程', icon: GraduationCap },
  { key: 'article', label: '文章', icon: PenLine },
  { key: 'film', label: '影视', icon: Film },
  { key: 'music', label: '音乐', icon: Music },
  { key: 'photo', label: '摄影', icon: Camera },
  { key: 'globe', label: '网页', icon: Globe },
  { key: 'idea', label: '想法', icon: Lightbulb },
  { key: 'tag', label: '标签', icon: Tag },
]

export function typeIcon(key: string | undefined): LucideIcon {
  return TYPE_ICON_CHOICES.find((c) => c.key === key)?.icon ?? Tag
}
