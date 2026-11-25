/** Порог XP для уровня Expert (после Senior 5000–10000). */
export const CAREER_XP_EXPERT = 10_000

export type CareerLevelLabel = 'Junior' | 'Middle' | 'Senior' | 'Expert'

export interface CareerLevelInfo {
  label: CareerLevelLabel
  nextLabel: CareerLevelLabel | null
  current: number
  max: number
  percent: number
  isMaxLevel: boolean
  /** 1 = junior … 4 = expert — для дорожки карьерных путей */
  rank: number
}

export function getCareerLevelInfo(xp: number): CareerLevelInfo {
  if (xp < 1500) {
    return {
      label: 'Junior',
      nextLabel: 'Middle',
      current: xp,
      max: 1500,
      percent: Math.round((xp / 1500) * 100),
      isMaxLevel: false,
      rank: 1,
    }
  }
  if (xp < 5000) {
    return {
      label: 'Middle',
      nextLabel: 'Senior',
      current: xp - 1500,
      max: 3500,
      percent: Math.round(((xp - 1500) / 3500) * 100),
      isMaxLevel: false,
      rank: 2,
    }
  }
  if (xp < CAREER_XP_EXPERT) {
    return {
      label: 'Senior',
      nextLabel: 'Expert',
      current: xp - 5000,
      max: 5000,
      percent: Math.round(((xp - 5000) / 5000) * 100),
      isMaxLevel: false,
      rank: 3,
    }
  }
  return {
    label: 'Expert',
    nextLabel: null,
    current: xp,
    max: CAREER_XP_EXPERT,
    percent: 100,
    isMaxLevel: true,
    rank: 4,
  }
}
