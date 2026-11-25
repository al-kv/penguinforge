import { create } from 'zustand'

export type DashboardStats = {
  due_today: number
  total_cards: number
  mature_cards: number
  success_rate: number
}

type DashboardStoreState = {
  stats: DashboardStats | null
  setStats: (stats: DashboardStats | null) => void
}

export const useDashboardStore = create<DashboardStoreState>((set) => ({
  stats: null,
  setStats: (stats) => set({ stats }),
}))
