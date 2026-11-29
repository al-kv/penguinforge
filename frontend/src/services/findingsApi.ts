import api from './api'

export type FindingDraft = {
  id: string
  filename: string
  title: string
  description: string
  level: string
  themes: string[]
  created_at?: string
  size?: number
  runnable?: boolean
  reason?: string
  check_status?: string
  check_note?: string
}

export type FindingDetails = FindingDraft & {
  yaml: string
  action_cmd?: string
  check_cmd?: string
}

export type FindingStartResponse = {
  sandbox_id: string
  session_id: string
  ws_token?: string
  ws_url?: string
  [key: string]: unknown
}

export const findingsApi = {
  list: () => api.get<FindingDraft[]>('/findings'),
  get: (id: string) => api.get<FindingDetails>(`/findings/${encodeURIComponent(id)}`),
  start: (id: string) => api.post<FindingStartResponse>(`/findings/${encodeURIComponent(id)}/start`),
}

export default findingsApi
