import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Upload, FileJson, AlertTriangle, ClipboardList } from 'lucide-react'
import { Modal, Button } from './Modal'
import { useStore } from '@/store/useStore'
import { toast } from '@/store/useToast'
import type { AppData, ResourceType, ResourceTypeDef } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
}

function isValidData(d: unknown): d is AppData {
  if (!d || typeof d !== 'object') return false
  const o = d as Record<string, unknown>
  return (
    Array.isArray(o.resources) && Array.isArray(o.directions) && Array.isArray(o.platforms)
  )
}

/** 旧数据里的类型写法 → 默认类型 id（自定义类型按名称优先匹配） */
const TYPE_ALIAS: Record<string, ResourceType> = {
  书籍: 'book',
  书: 'book',
  book: 'book',
  视频课: 'video',
  视频: 'video',
  video: 'video',
  音频课: 'audio',
  音频: 'audio',
  audio: 'audio',
  碎片化: 'fragment',
  碎片: 'fragment',
  文章: 'fragment',
  fragment: 'fragment',
}

const BULK_PALETTE = ['#6366f1', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#8b5cf6']

interface BulkRow {
  title: string
  dirName: string
  type: ResourceType
  platName: string
  url: string
  notes: string
  completed: boolean
  pinned: boolean
}

const DONE_ALIAS = ['完成', '已完成', '已读', '看过', 'done', 'x', '✅', '√']
const PIN_ALIAS = ['置顶', '正在学习', '进行中', '在读', '在学', 'current', 'pin']

const SAMPLE = `标题 | 方向 | 类型 | 载体 | 链接 | 备注 | 状态
深度学习 | AI 学习 | 书籍 | 微信读书 | | 第 3 章开始 |
摄影构图课 | 摄影 | 视频课 | 哔哩哔哩 | | 《美国纽约摄影学院》 |
正念冥想入门 | 正念 | 音频课 | 得到 | | | 正在学习
艺术的故事 | 艺术 | 书籍 | 纸质书 | | 家里书架上 | 已完成`

/**
 * 解析每行：标题 | 方向 | 类型 | 载体 | 链接 | 备注 | 状态
 * 分隔符支持 | 或 Tab；状态列可选，填「已完成」或「置顶 / 正在学习」
 */
export function parseRows(
  text: string,
  types: ResourceTypeDef[],
): { rows: BulkRow[]; bad: number } {
  const rows: BulkRow[] = []
  let bad = 0
  const byLabel = new Map<string, string>()
  for (const t of types) byLabel.set(t.label.trim(), t.id)
  const fallbackType = types[0]?.id ?? 'book'
  const resolveType = (raw: string): ResourceType =>
    byLabel.get(raw) ?? TYPE_ALIAS[raw.toLowerCase()] ?? TYPE_ALIAS[raw] ?? fallbackType

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith('//')) continue
    const cells = line.split(/\t|\s*\|\s*/).map((c) => c.trim())
    const first = cells[0] ?? ''
    if (['标题', 'title', '名称'].includes(first.toLowerCase())) continue
    if (!first) {
      bad++
      continue
    }
    const status = (cells[6] ?? '').toLowerCase()
    rows.push({
      title: first,
      dirName: cells[1] ?? '',
      type: resolveType(cells[2] ?? ''),
      platName: cells[3] ?? '',
      url: cells[4] ?? '',
      notes: cells[5] ?? '',
      completed: DONE_ALIAS.includes(status),
      pinned: PIN_ALIAS.includes(status),
    })
  }
  return { rows, bad }
}

export function BackupMenu({ open, onClose }: Props) {
  const getData = useStore((s) => s.getData)
  const importLocalData = useStore((s) => s.importLocalData)
  const mergeData = useStore((s) => s.mergeData)
  const fileRef = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<AppData | null>(null)
  const [parseError, setParseError] = useState('')
  const [bulkText, setBulkText] = useState('')

  const directions = useStore((s) => s.directions)
  const platforms = useStore((s) => s.platforms)
  const types = useStore((s) => s.types)
  const bulk = useMemo(() => parseRows(bulkText, types), [bulkText, types])

  const bulkStats = useMemo(() => {
    const dirNames = new Set(directions.map((d) => d.name))
    const platNames = new Set(platforms.map((p) => p.name))
    const newDirs = new Set<string>()
    const newPlats = new Set<string>()
    for (const r of bulk.rows) {
      if (r.dirName && !dirNames.has(r.dirName)) newDirs.add(r.dirName)
      if (r.platName && !platNames.has(r.platName)) newPlats.add(r.platName)
    }
    return { newDirs: [...newDirs], newPlats: [...newPlats] }
  }, [bulk.rows, directions, platforms])

  const doBulkImport = () => {
    if (!bulk.rows.length) return toast.error('没有可导入的行')
    let added = 0
    let skipped = 0
    // 用名称缓存已确认/已新建的方向与载体，避免同一批内重复创建
    const dirCache = new Map<string, string>()
    const platCache = new Map<string, string>()
    for (const d of useStore.getState().directions) dirCache.set(d.name, d.id)
    for (const p of useStore.getState().platforms) platCache.set(p.name, p.id)

    for (const row of bulk.rows) {
      const cur = useStore.getState()

      // 方向：按名称匹配，找不到则新建
      let dirId = row.dirName ? dirCache.get(row.dirName) : undefined
      if (!dirId) {
        if (!row.dirName) {
          const first = cur.directions[0]
          const created = first ?? cur.addDirection('未分类', BULK_PALETTE[0])
          dirId = created.id
        } else {
          const created = cur.addDirection(
            row.dirName,
            BULK_PALETTE[cur.directions.length % BULK_PALETTE.length],
          )
          dirId = created.id
          dirCache.set(row.dirName, dirId)
        }
      }

      // 载体：按名称匹配，找不到则新建
      let platId = row.platName ? platCache.get(row.platName) : undefined
      if (!platId) {
        if (!row.platName) {
          platId =
            cur.platforms.find((p) => p.id === 'plat-custom')?.id ??
            cur.addPlatform('自定义', '#94a3b8').id
        } else {
          platId = cur.addPlatform(row.platName, '#64748b').id
          platCache.set(row.platName, platId)
        }
      }

      // 同方向下「同名同类型」视为重复，跳过
      const dup = useStore
        .getState()
        .resources.some((r) => r.directionId === dirId && r.title === row.title && r.type === row.type)
      if (dup) {
        skipped++
        continue
      }
      const created = cur.addResource({
        title: row.title,
        directionId: dirId,
        type: row.type,
        platformId: platId,
        url: row.url,
        notes: row.notes,
      })
      if (row.completed) {
        useStore
          .getState()
          .updateResource(created.id, { completed: true, completedAt: new Date().toISOString() })
      } else if (row.pinned) {
        useStore.getState().updateResource(created.id, { pinned: true })
      }
      added++
    }
    toast.success(`已导入 ${added} 条${skipped ? `，跳过重复 ${skipped} 条` : ''}`)
    setBulkText('')
    onClose()
  }

  useEffect(() => {
    if (!open) {
      setParsed(null)
      setParseError('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }, [open])

  const handleExport = () => {
    const data = getData()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `learning-backup-${stamp}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success('已导出备份文件')
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result))
        if (!isValidData(data)) {
          setParseError('文件格式不正确：缺少 resources / directions / platforms')
          setParsed(null)
          return
        }
        setParseError('')
        setParsed(data)
      } catch {
        setParseError('无法解析 JSON 文件')
        setParsed(null)
      }
    }
    reader.readAsText(file)
  }

  const doImport = (mode: 'overwrite' | 'merge') => {
    if (!parsed) return
    if (mode === 'overwrite') {
      if (!window.confirm('覆盖导入将替换当前所有数据，确定吗？')) return
      importLocalData(parsed)
      toast.success('已覆盖导入')
    } else {
      mergeData(parsed)
      toast.success('已合并导入（按 ID 去重）')
    }
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="导入 / 导出备份" size="md">
      <div className="space-y-5">
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <Download size={18} />
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium">导出备份</div>
              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                把当前全部数据保存为 JSON 文件，用于存档或迁移到其他设备。
              </div>
            </div>
            <Button onClick={handleExport}>
              <FileJson size={15} /> 导出 JSON
            </Button>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <Upload size={18} />
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium">导入备份</div>
              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                选择之前导出的 JSON 文件，可覆盖或合并到当前数据。
              </div>
            </div>
            <Button variant="default" onClick={() => fileRef.current?.click()}>
              选择文件
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFile}
            />
          </div>

          {parseError && (
            <div className="mt-3 flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
              <AlertTriangle size={14} /> {parseError}
            </div>
          )}

          {parsed && (
            <div className="mt-3 p-3 rounded-lg bg-stone-50 dark:bg-stone-800/60">
              <div className="text-xs text-stone-500 dark:text-stone-400 mb-2">
                文件内容预览：
              </div>
              <div className="flex gap-4 text-sm">
                <span>
                  方向 <strong>{parsed.directions.length}</strong>
                </span>
                <span>
                  载体 <strong>{parsed.platforms.length}</strong>
                </span>
                <span>
                  资源 <strong>{parsed.resources.length}</strong>
                </span>
              </div>
              <div className="flex gap-2 mt-3">
                <Button
                  variant="danger"
                  onClick={() => doImport('overwrite')}
                  className="flex-1 justify-center"
                >
                  覆盖导入
                </Button>
                <Button
                  variant="primary"
                  onClick={() => doImport('merge')}
                  className="flex-1 justify-center"
                >
                  合并导入
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* 从文本批量导入（适合从备忘录整理后粘贴） */}
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
              <ClipboardList size={18} />
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium">从文本批量导入</div>
              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                每行一条资源，字段用 <code className="font-mono">|</code> 或 Tab 分隔，顺序为：
                标题 | 方向 | 类型 | 载体 | 链接 | 备注 | 状态。
                最后一列可选，填「已完成」或「正在学习」。方向和载体不存在时会自动创建。
              </div>
            </div>
            <Button
              variant="ghost"
              onClick={() => setBulkText(SAMPLE)}
              className="shrink-0 px-2.5 py-1.5 text-xs"
            >
              填入示例
            </Button>
          </div>

          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={'深度学习 | AI 学习 | 书籍 | 微信读书 | | 第 3 章\n摄影构图课 | 摄影 | 视频课 | 哔哩哔哩'}
            className="mt-3 w-full min-h-[140px] resize-y px-3 py-2 text-xs rounded-lg bg-stone-100 dark:bg-stone-800 border border-transparent focus:border-stone-300 dark:focus:border-stone-600 outline-none font-mono leading-relaxed"
          />

          {bulk.rows.length > 0 && (
            <div className="mt-3 p-3 rounded-lg bg-stone-50 dark:bg-stone-800/60 space-y-2">
              <div className="text-xs text-stone-600 dark:text-stone-300">
                识别到 <strong>{bulk.rows.length}</strong> 条资源
                {bulk.bad > 0 && `（${bulk.bad} 行无法解析）`}
                {bulkStats.newDirs.length > 0 && ` · 新建方向：${bulkStats.newDirs.join('、')}`}
                {bulkStats.newPlats.length > 0 && ` · 新建载体：${bulkStats.newPlats.join('、')}`}
              </div>
              <div className="max-h-24 overflow-y-auto scrollbar-thin text-[11px] text-stone-500 dark:text-stone-400 font-mono space-y-0.5">
                {bulk.rows.slice(0, 30).map((r, i) => (
                  <div key={i} className="truncate">
                    {i + 1}. {r.title}
                    {r.dirName ? ` · ${r.dirName}` : ''}
                    {r.platName ? ` · ${r.platName}` : ''}
                  </div>
                ))}
                {bulk.rows.length > 30 && <div>… 还有 {bulk.rows.length - 30} 条</div>}
              </div>
              <Button
                variant="primary"
                onClick={doBulkImport}
                className="w-full justify-center"
              >
                导入这 {bulk.rows.length} 条
              </Button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
