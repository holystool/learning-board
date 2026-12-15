import { describe, expect, it } from 'vitest'
import { readShareDraft } from '@/App'

/** readShareDraft 只读 window.location.search，这里按用例替换即可 */
function withSearch(params: Record<string, string> | string): void {
  const search = typeof params === 'string' ? params : `?${new URLSearchParams(params).toString()}`
  Object.defineProperty(globalThis.window, 'location', {
    value: { search },
    writable: true,
    configurable: true,
  })
}

describe('readShareDraft 参数缺失', () => {
  it('没有任何参数时不唤起', () => {
    withSearch('')
    expect(readShareDraft()).toBeNull()
  })

  it('只有无关参数（如 add=1）时不唤起', () => {
    withSearch({ add: '1' })
    expect(readShareDraft()).toBeNull()
  })

  it('参数存在但全是空白时不唤起', () => {
    withSearch({ title: '   ', url: '  ', text: '\n\t ' })
    expect(readShareDraft()).toBeNull()
  })
})

describe('readShareDraft 正常输入', () => {
  it('只给 title 时标题取参数，链接与备注为空', () => {
    withSearch({ title: '深度学习' })

    expect(readShareDraft()).toEqual({
      title: '深度学习',
      url: '',
      notes: '',
      type: undefined,
    })
  })

  it('只给 url 时从链接路径猜标题，并丢弃查询参数', () => {
    withSearch({ url: 'https://example.com/notes/hello-world?utm_source=share&id=12' })

    expect(readShareDraft()).toEqual({
      title: 'notes · hello world',
      url: 'https://example.com/notes/hello-world?utm_source=share&id=12',
      notes: '',
      type: undefined,
    })
  })

  it('链接里的 & 与 ? 不会被参数解析截断', () => {
    const url = 'https://www.bilibili.com/video/BV1xx411c7mD?p=1&t=30'
    withSearch({ url })

    expect(readShareDraft()?.url).toBe(url)
  })

  it('type 参数透传给草稿', () => {
    withSearch({ title: '某播客', type: 'audio' })

    expect(readShareDraft()?.type).toBe('audio')
  })
})

describe('readShareDraft 分享文本解析', () => {
  it('文本含链接时，链接进 url，剩余文本当标题', () => {
    withSearch({ text: '好文章 https://example.com/post/abc-def' })

    const d = readShareDraft()
    expect(d?.url).toBe('https://example.com/post/abc-def')
    expect(d?.title).toBe('好文章')
    expect(d?.notes).toBe('')
  })

  it('同时有 title 与 text 时，剩余文本进备注', () => {
    withSearch({ title: '我的收藏', text: '这段值得记一下 https://example.com/post/abc' })

    expect(readShareDraft()).toEqual({
      title: '我的收藏',
      url: 'https://example.com/post/abc',
      notes: '这段值得记一下',
      type: undefined,
    })
  })

  it('文本里只有链接时按链接猜标题', () => {
    withSearch({ text: 'https://example.com/notes/hello-world' })

    expect(readShareDraft()).toMatchObject({
      title: 'notes · hello world',
      url: 'https://example.com/notes/hello-world',
    })
  })

  it('文本没有链接时链接为空，文本本身当标题', () => {
    withSearch({ text: '待补链接的一本书' })

    expect(readShareDraft()).toEqual({
      title: '待补链接的一本书',
      url: '',
      notes: '',
      type: undefined,
    })
  })

  it('文本中的多余空白被折叠成单个空格', () => {
    withSearch({ text: '  一本   很好看的\n\n书  ' })

    expect(readShareDraft()?.title).toBe('一本 很好看的 书')
  })

  it('过长文本按 80 字截断标题', () => {
    const long = '长'.repeat(120)
    withSearch({ text: long })

    expect(readShareDraft()?.title).toBe('长'.repeat(80))
  })

  it('url 参数优先于文本里的链接', () => {
    withSearch({ text: '标题 https://a.example.com/x/y', url: 'https://b.example.com/foo/bar' })

    const d = readShareDraft()
    expect(d?.url).toBe('https://b.example.com/foo/bar')
    expect(d?.title).toBe('标题')
  })
})

describe('readShareDraft 非法链接', () => {
  it('链接无法解析时不抛错，原样作为标题', () => {
    withSearch({ url: 'not-a-url' })

    expect(readShareDraft()).toMatchObject({ title: 'not-a-url', url: 'not-a-url' })
  })

  it('链接主机名很短且路径无意义时回落到域名', () => {
    withSearch({ url: 'https://www.x.com/a' })

    expect(readShareDraft()?.title).toBe('x.com')
  })
})
