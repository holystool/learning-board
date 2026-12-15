import { describe, expect, it } from 'vitest'
import { parseRows } from '@/components/BackupMenu'
import type { ResourceTypeDef } from '@/types'

const types: ResourceTypeDef[] = [
  { id: 'book', label: '书籍', color: '#6366f1', icon: 'book', order: 0 },
  { id: 'video', label: '视频课', color: '#f59e0b', icon: 'video', order: 1 },
  { id: 'audio', label: '音频课', color: '#10b981', icon: 'audio', order: 2 },
  { id: 'paper', label: '论文', color: '#ec4899', icon: 'file', order: 3 },
]

describe('parseRows 正常输入', () => {
  it('按「标题 | 方向 | 类型 | 载体 | 链接 | 备注 | 状态」逐列解析', () => {
    const { rows, bad } = parseRows(
      '深度学习 | AI 学习 | 书籍 | 微信读书 | https://weread.qq.com/a | 第 3 章开始 |',
      types,
    )

    expect(bad).toBe(0)
    expect(rows).toEqual([
      {
        title: '深度学习',
        dirName: 'AI 学习',
        type: 'book',
        platName: '微信读书',
        url: 'https://weread.qq.com/a',
        notes: '第 3 章开始',
        completed: false,
        pinned: false,
      },
    ])
  })

  it('Tab 分隔与竖线分隔等价，未用到的列可为空', () => {
    const { rows } = parseRows(
      ['摄影构图课\t摄影\t视频课\t哔哩哔哩\t\t《美国纽约摄影学院》', '艺术的故事'].join('\n'),
      types,
    )

    expect(rows).toEqual([
      {
        title: '摄影构图课',
        dirName: '摄影',
        type: 'video',
        platName: '哔哩哔哩',
        url: '',
        notes: '《美国纽约摄影学院》',
        completed: false,
        pinned: false,
      },
      {
        title: '艺术的故事',
        dirName: '',
        type: 'book',
        platName: '',
        url: '',
        notes: '',
        completed: false,
        pinned: false,
      },
    ])
  })

  it('链接里的查询参数与 & 不被当作分隔符截断', () => {
    const { rows } = parseRows(
      '某课程 | | 视频课 | B 站 | https://www.bilibili.com/video/BV1xx411c7mD?p=1&t=30 | |',
      types,
    )

    expect(rows[0].url).toBe('https://www.bilibili.com/video/BV1xx411c7mD?p=1&t=30')
  })
})

describe('parseRows 空行与表头', () => {
  it('忽略空行、纯空白行以及 # / // 注释行', () => {
    const { rows, bad } = parseRows(
      ['', '   ', '# 这是注释', '// 也是注释', '\t\t', '第一行'].join('\r\n'),
      types,
    )

    expect(bad).toBe(0)
    expect(rows.map((r) => r.title)).toEqual(['第一行'])
  })

  it('识别并跳过「标题 / title / 名称」表头', () => {
    const { rows, bad } = parseRows(
      ['标题 | 方向 | 类型', 'title | dir | type', '名称 | 方向 | 类型', '真正的标题'].join('\n'),
      types,
    )

    expect(bad).toBe(0)
    expect(rows.map((r) => r.title)).toEqual(['真正的标题'])
  })

  it('整段只有空白时返回空结果', () => {
    expect(parseRows(' \n\t\n  ', types)).toEqual({ rows: [], bad: 0 })
  })
})

describe('parseRows 异常行', () => {
  it('首列为空（如以分隔符开头）计入 bad，不产生数据行', () => {
    const { rows, bad } = parseRows(['| 方向 | 书籍', '  |  ', '正常行'].join('\n'), types)

    expect(bad).toBe(2)
    expect(rows.map((r) => r.title)).toEqual(['正常行'])
  })

  it('分隔符缺失时整行当作标题，其余列为空', () => {
    const { rows, bad } = parseRows('只有标题没有分隔符', types)

    expect(bad).toBe(0)
    expect(rows[0]).toMatchObject({
      title: '只有标题没有分隔符',
      dirName: '',
      url: '',
      notes: '',
    })
  })

  it('列数不足时缺的列取空串，不留 undefined', () => {
    const { rows } = parseRows('只有标题 | 只有方向', types)

    expect(rows[0]).toMatchObject({
      title: '只有标题',
      dirName: '只有方向',
      platName: '',
      url: '',
      notes: '',
      completed: false,
      pinned: false,
    })
    expect(rows[0].type).toBe('book')
  })

  it('单元格两侧的多余空白被裁剪', () => {
    const { rows } = parseRows('   某个标题   |   方向   |  视频课  |   B 站   ', types)

    expect(rows[0]).toMatchObject({
      title: '某个标题',
      dirName: '方向',
      type: 'video',
      platName: 'B 站',
    })
  })
})

describe('parseRows 类型解析', () => {
  it('优先按自定义类型名称匹配', () => {
    expect(parseRows('论文一 | | 论文', types).rows[0].type).toBe('paper')
  })

  it('兼容旧别名与英文 id（不区分大小写）', () => {
    expect(parseRows('A | | 书', types).rows[0].type).toBe('book')
    expect(parseRows('B | | video', types).rows[0].type).toBe('video')
    expect(parseRows('C | | AUDIO', types).rows[0].type).toBe('audio')
    expect(parseRows('D | | 碎片化', types).rows[0].type).toBe('fragment')
  })

  it('无法识别的类型回落到第一个类型', () => {
    expect(parseRows('A | | 未知类型', types).rows[0].type).toBe('book')
    expect(parseRows('B | |', types).rows[0].type).toBe('book')
  })

  it('没有可用类型时回落到 book', () => {
    expect(parseRows('A | | 书籍', []).rows[0].type).toBe('book')
  })
})

describe('parseRows 状态列', () => {
  const status = (raw: string) => parseRows(`示例 | | | | | | ${raw}`, types).rows[0]

  it('「已完成 / 已读 / done / 大写 DONE」视为完成', () => {
    for (const raw of ['已完成', '已读', 'done', 'DONE']) {
      expect(status(raw)).toMatchObject({ completed: true, pinned: false })
    }
  })

  it('「正在学习 / 置顶 / 在读」视为置顶', () => {
    for (const raw of ['正在学习', '置顶', '在读']) {
      expect(status(raw)).toMatchObject({ completed: false, pinned: true })
    }
  })

  it('空或无法识别的状态两者皆为 false', () => {
    expect(status('')).toMatchObject({ completed: false, pinned: false })
    expect(status('随便写点什么')).toMatchObject({ completed: false, pinned: false })
  })
})
