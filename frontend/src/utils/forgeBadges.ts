export type DifficultyBadge = {
  text: string
  chip: string
}

export function getDifficultyChip(difficulty?: string, fallback: 'junior' | 'none' = 'junior'): DifficultyBadge {
  switch (difficulty) {
    case 'beginner':
    case 'junior':
      return { text: 'JUNIOR', chip: 'forge-chip forge-chip--junior' }
    case 'intermediate':
    case 'middle':
      return { text: 'MIDDLE', chip: 'forge-chip forge-chip--middle' }
    case 'advanced':
    case 'senior':
      return { text: 'SENIOR', chip: 'forge-chip forge-chip--senior' }
    default:
      return fallback === 'none'
        ? { text: '', chip: 'forge-chip forge-chip--muted' }
        : { text: 'JUNIOR', chip: 'forge-chip forge-chip--junior' }
  }
}
