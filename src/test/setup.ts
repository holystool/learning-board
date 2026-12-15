/**
 * Node 环境下没有 localStorage，而 store 的 persist 中间件依赖
 * window.localStorage 才会挂载 persist API（migrate 等）。这里用内存实现顶替。
 */
class MemoryStorage implements Storage {
  private data = new Map<string, string>()

  get length(): number {
    return this.data.size
  }

  clear(): void {
    this.data.clear()
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.data.delete(key)
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value))
  }
}

const storage = new MemoryStorage()

Object.defineProperty(globalThis, 'localStorage', {
  value: storage,
  writable: true,
  configurable: true,
})

Object.defineProperty(globalThis, 'window', {
  value: { localStorage: storage },
  writable: true,
  configurable: true,
})
