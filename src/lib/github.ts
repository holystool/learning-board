import type { AppData } from '@/types'
import { GIST_FILENAME, DATA_VERSION } from '@/lib/constants'

const API_BASE = 'https://api.github.com'

interface GistFile {
  filename: string
  content: string
  truncated?: boolean
}
interface GistResponse {
  id: string
  description: string | null
  public: boolean
  files: Record<string, GistFile>
  updated_at: string
}

/** 鉴权与 GET/PATCH/POST 封装 */
async function request<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const body = await res.json()
      msg = body?.message ?? msg
    } catch {
      /* ignore */
    }
    throw new Error(`GitHub ${res.status}: ${msg}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

/** 一次拉取的完整快照：数据 + 服务端记录的更新时间 */
export interface GistSnapshot {
  data: AppData
  updatedAt: string
}

/** 拉取 Gist 快照（数据 + updated_at） */
export async function fetchGistSnapshot(token: string, gistId: string): Promise<GistSnapshot> {
  const gist = await request<GistResponse>(`/gists/${gistId}`, token)
  const file = gist.files[GIST_FILENAME]
  if (!file) {
    throw new Error(`Gist 中未找到 ${GIST_FILENAME}`)
  }
  if (file.truncated) {
    throw new Error('数据文件过大被截断，请改用导出/导入 JSON')
  }
  const data = JSON.parse(file.content) as AppData
  return { data, updatedAt: gist.updated_at }
}

/** 创建一个新的私有 Gist 并写入数据 */
export async function createGist(
  token: string,
  data: AppData,
): Promise<{ id: string; updatedAt: string }> {
  const body = {
    description: 'Learning Board · 学习资源看板 · 自动同步数据（私有）',
    public: false,
    files: {
      [GIST_FILENAME]: { content: JSON.stringify(data, null, 2) },
    },
  }
  const gist = await request<GistResponse>(`/gists`, token, {
    method: 'POST',
    body: JSON.stringify(body),
  })
  return { id: gist.id, updatedAt: gist.updated_at }
}

/** 更新已有 Gist 中的数据，返回服务端记录的新 updated_at */
export async function updateGist(
  token: string,
  gistId: string,
  data: AppData,
): Promise<string> {
  const body = {
    files: {
      [GIST_FILENAME]: { content: JSON.stringify(data, null, 2) },
    },
  }
  const gist = await request<GistResponse>(`/gists/${gistId}`, token, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  return gist.updated_at
}

/** 校验令牌是否有效（顺便取用户名） */
export async function verifyToken(token: string): Promise<string> {
  const user = await request<{ login: string }>(`/user`, token)
  return user.login
}

export { DATA_VERSION }
