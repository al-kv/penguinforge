export type CareerPathGroup = 'career' | 'specialization'

export type CareerPathMeta = {
  slug: string
  title: string
  description: string
  group: CareerPathGroup
  groupLabel: string
  levelKey: string
  weeks: number
  skills: string[]
}

/** Карьерные пути — те же, что в сайдбаре и /paths */
export const CAREER_PATHS: CareerPathMeta[] = [
  {
    slug: 'linux-junior-admin',
    title: 'Linux Junior Admin',
    description: 'С нуля до уверенного Junior: терминал, файлы, права, bash и практика в лаборатории.',
    group: 'career',
    groupLabel: 'Junior',
    levelKey: 'junior',
    weeks: 6,
    skills: ['Командная строка', 'Файловая система', 'Bash', 'Права доступа'],
  },
  {
    slug: 'linux-middle-admin',
    title: 'Linux Middle Admin',
    description: 'Сети, сервисы, Docker, автоматизация — углублённое администрирование.',
    group: 'career',
    groupLabel: 'Middle',
    levelKey: 'middle',
    weeks: 8,
    skills: ['TCP/IP', 'Docker', 'Ansible', 'Мониторинг'],
  },
  {
    slug: 'devops-practitioner',
    title: 'DevOps Practitioner',
    description: 'CI/CD, контейнеры, деплой и инфраструктура как код.',
    group: 'specialization',
    groupLabel: 'DevOps',
    levelKey: 'specialization_devops',
    weeks: 10,
    skills: ['GitLab CI', 'Helm', 'Prometheus', 'ArgoCD'],
  },
  {
    slug: 'troubleshooting-master',
    title: 'Troubleshooting Master',
    description: 'Диагностика под давлением: логи, сеть, postmortem и Chaos-сценарии.',
    group: 'specialization',
    groupLabel: 'Troubleshooting',
    levelKey: 'specialization_troubleshooting',
    weeks: 10,
    skills: ['Логи', 'strace', 'tcpdump', 'Инциденты'],
  },
  {
    slug: 'cyber-defense-analyst',
    title: 'Cyber Defense Analyst',
    description: 'Blue Team: периметр, мониторинг угроз, SIEM и расследование.',
    group: 'specialization',
    groupLabel: 'Cyber Defense',
    levelKey: 'specialization_cyberdefense',
    weeks: 10,
    skills: ['Трафик', 'IDS/SIEM', 'Харденинг', 'Forensics'],
  },
  {
    slug: 'import-substitution-specialist',
    title: 'Специалист по импортозамещению',
    description: 'Astra Linux и РЕД ОС: миграция, сертификация и администрирование в контуре импортозамещения.',
    group: 'specialization',
    groupLabel: 'Импорт',
    levelKey: 'specialization_import',
    weeks: 10,
    skills: ['Astra Linux', 'РЕД ОС', 'Миграция', 'Сертификация'],
  },
]

export const CAREER_PATH_GROUPS = [
  { id: 'career' as const, title: 'Карьерный путь', subtitle: 'От Junior к Middle — последовательное развитие' },
  { id: 'specialization' as const, title: 'Специализация', subtitle: 'Углубление в DevOps, инциденты или защиту' },
]
