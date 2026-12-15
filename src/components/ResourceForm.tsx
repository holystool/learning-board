import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { Modal, Button } from './Modal'
import { useStore, type ResourceInput } from '@/store/useStore'
import { toast } from '@/store/useToast'
import type { Resource, ResourceType } from '@/types'
import { isValidUrl } from '@/lib/openUrl'
import { cn } from '@/lib/utils'
import { ColorPicker, COLORS } from './ColorPicker'

interface Props {
  open: boolean
  onClose: () => void
  initial?: Resource | null
  /** 外部传入的预填值（如从分享菜单/链接参数唤起） */
  draft?: {
    title?: string
    url?: string
    notes?: string
    type?: string
  } | null
}

const inputCls =
  'w-full px-3 py-2 text-sm rounded-lg bg-stone-100 dark:bg-stone-800 border border-transparent focus:border-stone-300 dark:focus:border-stone-600 focus:bg-white dark:focus:bg-stone-900 outline-none transition text-stone-800 dark:text-stone-100 placeholder:text-stone-400'

export function ResourceForm({ open, onClose, initial, draft }: Props) {
  const directions = useStore((s) => s.directions)
  const platforms = useStore((s) => s.platforms)
  const platformCategories = useStore((s) => s.platformCategories)
  const types = useStore((s) => s.types)
  const addResource = useStore((s) => s.addResource)
  const updateResource = useStore((s) => s.updateResource)
  const addDirection = useStore((s) => s.addDirection)
  const addPlatform = useStore((s) => s.addPlatform)

  const [title, setTitle] = useState('')
  const [directionId, setDirectionId] = useState('')
  const [type, setType] = useState<ResourceType>('book')
  const [platformId, setPlatformId] = useState('')
  const [url, setUrl] = useState('')
  const [cover, setCover] = useState('')
  const [bg, setBg] = useState('')
  const [pinned, setPinned] = useState(false)
  const [notes, setNotes] = useState('')

  const [newDir, setNewDir] = useState('')
  const [newPlat, setNewPlat] = useState('')
  const [showNewDir, setShowNewDir] = useState(false)
  const [showNewPlat, setShowNewPlat] = useState(false)

  useEffect(() => {
    if (!open) return
    if (initial) {
      setTitle(initial.title)
      setDirectionId(initial.directionId)
      setType(initial.type)
      setPlatformId(initial.platformId)
      setUrl(initial.url)
      setCover(initial.cover ?? '')
      setBg(initial.bg ?? '')
      setPinned(initial.pinned)
      setNotes(initial.notes)
    } else {
      // 分享唤起时：类型默认碎片化、载体默认网页类载体
      const shared = !!draft
      const fallbackType = shared
        ? types.find((t) => t.label.includes('碎片'))?.id ?? types[0]?.id ?? ''
        : types[0]?.id ?? ''
      const fallbackPlatform = shared
        ? platforms.find((p) => /网页|浏览器|web|safari|链接/i.test(p.name)) ??
          platforms[0]
        : platforms[0]

      setTitle(draft?.title ?? '')
      setDirectionId(directions[0]?.id ?? '')
      setType(
        draft?.type && types.some((t) => t.id === draft.type)
          ? draft.type
          : fallbackType,
      )
      setPlatformId(fallbackPlatform?.id ?? '')
      setUrl(draft?.url || fallbackPlatform?.scheme || '')
      setCover('')
      setBg('')
      setPinned(false)
      setNotes(draft?.notes ?? '')
    }
    setNewDir('')
    setNewPlat('')
    setShowNewDir(false)
    setShowNewPlat(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial, draft])

  const submit = () => {
    if (!title.trim()) return toast.error('请输入标题')
    if (!directionId) return toast.error('请选择或新增方向')
    if (!platformId) return toast.error('请选择或新增载体')
    if (url.trim() && !isValidUrl(url)) {
      return toast.error('链接格式不正确（https://… 或 App 协议如 weread://）')
    }

    const input: ResourceInput = {
      title,
      directionId,
      type,
      platformId,
      url,
      cover,
      bg,
      notes,
      pinned,
    }
    if (initial) updateResource(initial.id, input)
    else addResource(input)
    toast.success(initial ? '已更新资源' : '已添加资源')
    onClose()
  }

  const saveNewDir = () => {
    if (!newDir.trim()) return
    const color = COLORS[directions.length % COLORS.length]
    const d = addDirection(newDir, color)
    setDirectionId(d.id)
    setNewDir('')
    setShowNewDir(false)
  }
  const saveNewPlat = () => {
    if (!newPlat.trim()) return
    const p = addPlatform(newPlat, '#64748b')
    setPlatformId(p.id)
    setNewPlat('')
    setShowNewPlat(false)
  }

  // 按分类分组，供载体下拉使用
  const sortedCategories = [...platformCategories].sort((a, b) => a.order - b.order)
  const knownCatIds = new Set(sortedCategories.map((c) => c.id))
  const groupedPlatforms = sortedCategories
    .map((c) => ({
      ...c,
      items: platforms.filter((p) => p.category === c.id),
    }))
    .filter((g) => g.items.length > 0)
  const uncategorized = platforms.filter((p) => !knownCatIds.has(p.category ?? ''))
  if (uncategorized.length) {
    groupedPlatforms.push({ id: '__none', label: '未分类', order: 999, items: uncategorized })
  }

  // 切换载体后自动填入该载体的链接 Scheme；换成无 Scheme 的载体时，仅清掉上次自动填的协议
  const handlePlatformChange = (id: string) => {
    const prevScheme = platforms.find((x) => x.id === platformId)?.scheme?.trim() ?? ''
    const nextScheme = platforms.find((x) => x.id === id)?.scheme?.trim() ?? ''
    setPlatformId(id)
    if (nextScheme) setUrl(nextScheme)
    else if (url.trim() === prevScheme) setUrl('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? '编辑资源' : '添加资源'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="primary" onClick={submit}>{initial ? '保存' : '添加'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="标题">
          <input
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：《深度学习》"
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="学习方向">
            <div className="flex gap-2">
              <select
                className={cn(inputCls, 'flex-1')}
                value={directionId}
                onChange={(e) => setDirectionId(e.target.value)}
              >
                {directions.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewDir((v) => !v)}
                className="shrink-0 p-2 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-700"
                title="新增方向"
              >
                <Plus size={16} />
              </button>
            </div>
            {showNewDir && (
              <div className="mt-2 flex gap-2">
                <input
                  className={inputCls}
                  value={newDir}
                  onChange={(e) => setNewDir(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveNewDir()}
                  placeholder="新方向名称"
                  autoFocus
                />
                <Button onClick={saveNewDir}>添加</Button>
              </div>
            )}
          </Field>

          <Field label="载体">
            <div className="flex gap-2">
              <select
                className={cn(inputCls, 'flex-1')}
                value={platformId}
                onChange={(e) => handlePlatformChange(e.target.value)}
              >
                {groupedPlatforms.map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {g.items.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewPlat((v) => !v)}
                className="shrink-0 p-2 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-700"
                title="新增载体"
              >
                <Plus size={16} />
              </button>
            </div>
            {showNewPlat && (
              <div className="mt-2 flex gap-2">
                <input
                  className={inputCls}
                  value={newPlat}
                  onChange={(e) => setNewPlat(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveNewPlat()}
                  placeholder="新载体名称"
                  autoFocus
                />
                <Button onClick={saveNewPlat}>添加</Button>
              </div>
            )}
          </Field>
        </div>

        <Field label="类型">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[...types]
              .sort((a, b) => a.order - b.order)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={cn(
                    'py-2 rounded-lg text-sm font-medium transition border truncate px-1',
                    type === t.id
                      ? 'bg-stone-900 text-white border-stone-900 dark:bg-white dark:text-stone-900 dark:border-white'
                      : 'bg-transparent text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800',
                  )}
                >
                  {t.label}
                </button>
              ))}
          </div>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="卡片底色" hint="可选">
            <div className="flex items-center gap-2 h-[38px]">
              <ColorPicker value={bg || '#e7e5e4'} allowNone onChange={setBg} />
              <span className="text-xs text-stone-400 dark:text-stone-500">
                {bg || '默认'}
              </span>
              {bg && (
                <button
                  type="button"
                  onClick={() => setBg('')}
                  className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 underline underline-offset-2"
                >
                  清除
                </button>
              )}
            </div>
          </Field>

          <Field label="置顶">
            <label className="flex items-center gap-2 h-[38px] px-3 rounded-lg bg-stone-100 dark:bg-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span className="text-sm text-stone-700 dark:text-stone-200">
                放入「正在学习」
              </span>
            </label>
          </Field>
        </div>

        <Field
          label="链接（可选）"
          hint="切换载体时会自动填入该载体的链接 Scheme，可继续补上具体页面"
        >
          <input
            className={inputCls}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://… 或 weread://、notion:// 等 App 协议；纸质书可留空"
          />
        </Field>

        <Field label="封面图片 URL（可选）">
          <input
            className={inputCls}
            value={cover}
            onChange={(e) => setCover(e.target.value)}
            placeholder="https://…/cover.jpg"
          />
        </Field>

        <Field label="备注">
          <textarea
            className={cn(inputCls, 'min-h-[80px] resize-y')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="简要记录内容、进度或想法…"
          />
        </Field>
      </div>
    </Modal>
  )
}

function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-1.5">
        {label}
        {hint && (
          <span className="ml-1.5 font-normal text-stone-400 dark:text-stone-500">{hint}</span>
        )}
      </label>
      {children}
    </div>
  )
}
