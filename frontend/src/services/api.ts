import axios from 'axios'
import { normalizeSandboxCheckResponse } from '../utils/sandboxCheck'
import { normalizeScenarioDifficulty } from '../utils/levelUi'
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
} from '../utils/authStorage'
import { refreshAccessToken } from '../utils/authSession'
import { useAuthStore } from '../store/authStore'

const env = (import.meta as any).env
const API_BASE_RAW = env?.VITE_API_URL
const API_BASE_RAW_STR = API_BASE_RAW ? String(API_BASE_RAW).trim() : ''
const API_BASE_RAW_NORMALIZED = API_BASE_RAW_STR.replace(/\/$/, '')
const IS_PROD = Boolean(env?.PROD)
const IS_LOCALHOST_BASE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(API_BASE_RAW_NORMALIZED)
const PAGE_IS_HTTPS = typeof window !== 'undefined' && window.location?.protocol === 'https:'
const API_BASE_UPGRADED =
  PAGE_IS_HTTPS && API_BASE_RAW_NORMALIZED.startsWith('http://')
    ? `https://${API_BASE_RAW_NORMALIZED.slice('http://'.length)}`
    : API_BASE_RAW_NORMALIZED
const API_BASE = API_BASE_UPGRADED && !(IS_PROD && IS_LOCALHOST_BASE) ? API_BASE_UPGRADED : ''
const MOCK_API_RAW = String(env?.VITE_MOCK_API || '').trim().toLowerCase()
const MOCK_API_ENV = MOCK_API_RAW === 'true'
const MOCK_API_ENV_SET = MOCK_API_RAW.length > 0
const MOCK_API = false // Отключаем mock режим, используем реальные сценарии
const API_BASE_WITHOUT_API_SUFFIX = API_BASE.replace(/\/+api$/i, '')
const BASE_URL = API_BASE_WITHOUT_API_SUFFIX ? `${API_BASE_WITHOUT_API_SUFFIX}/api` : '/api'

/** Базовый URL API (для sendBeacon и т.п.). */
export function getApiBaseUrl(): string {
  return BASE_URL
}

// Отладочная информация
console.log('🔧 Mock API Mode:', MOCK_API)
console.log('🔧 Base URL:', BASE_URL)
console.log('🔧 Using real labs and chaos scenarios')



type AnyConfig = any

type MockError = Error & {
  response?: {
    data?: any
    status?: number
  }
}

function jsonResponse(config: AnyConfig, status: number, data: any) {
  return Promise.resolve({
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
    request: {},
  })
}

function jsonError(config: AnyConfig, status: number, data: any) {
  const error: MockError = new Error(data?.error || 'Request failed')
  error.response = {
    data,
    status,
    statusText: String(status),
    headers: {},
    config,
    request: {},
  } as any
  return Promise.reject(error)
}

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeLS(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

function ensureMockSeed() {
  const seeded = readLS<boolean>('mock_seeded', false)
  if (seeded) return

  writeLS('mock_seeded', true)
  writeLS('mock_users', [{ id: 1, email: 'demo@demo.com', username: 'demo', password: 'demo' }])
  writeLS('mock_exercises', [
    {
      id: 1,
      title: 'Find all .log files',
      title_ru: 'Найти все .log файлы',
      description: 'Write a command that finds all .log files in /var/log.',
      description_ru: 'Напиши команду, которая найдёт все .log файлы в /var/log.',
      initial_code: 'find /var/log -name "*.log"',
      difficulty: 'beginner',
    },
    {
      id: 2,
      title: 'Search for error with grep',
      title_ru: 'Найти ошибки с помощью grep',
      description: 'Find lines containing "error" in app.log.',
      description_ru: 'Найди строки, содержащие "error" в app.log.',
      initial_code: 'grep -n "error" app.log',
      difficulty: 'intermediate',
    },
  ])
  writeLS('mock_exercises_completed', [])

  writeLS('mock_flashcards', [
    {
      id: 101,
      command: 'ls -la',
      question: "What does 'ls -la' do?",
      question_ru: "Что делает команда 'ls -la'?",
      answer: 'Lists all files (including hidden) with detailed info.',
      answer_ru: 'Показывает все файлы (включая скрытые) с подробной информацией.',
    },
    {
      id: 102,
      command: 'chmod 755 script.sh',
      question: "What does 'chmod 755 script.sh' do?",
      question_ru: "Что делает команда 'chmod 755 script.sh'?",
      answer: 'Sets permissions: owner rwx, group rx, others rx.',
      answer_ru: 'Выставляет права: владелец rwx, группа rx, остальные rx.',
    },
    {
      id: 103,
      command: 'grep -R "error" .',
      question: 'What does \'grep -R "error" .\' do?',
      question_ru: 'Что делает команда \'grep -R "error" .\'?',
      answer: 'Recursively searches for "error" in files under current directory.',
      answer_ru: 'Рекурсивно ищет "error" в файлах в текущей директории и ниже.',
    },
  ])
  writeLS('mock_flashcards_remaining', ['101', '102', '103'])
  writeLS('mock_history', [])

  writeLS('mock_commands', [
    {
      id: 'cmd_ls',
      name: 'ls',
      description: 'List directory contents.',
      syntax: 'ls [options] [file]',
      examples: ['ls -la', 'ls /home'],
      category: 'file',
      difficulty: 'beginner',
    },
    {
      id: 'cmd_chmod',
      name: 'chmod',
      description: 'Change file mode bits (permissions).',
      syntax: 'chmod [options] mode file',
      examples: ['chmod 755 script.sh', 'chmod -R 755 /var/www'],
      category: 'system',
      difficulty: 'intermediate',
    },
    {
      id: 'cmd_grep',
      name: 'grep',
      description: 'Print lines that match patterns.',
      syntax: 'grep [options] pattern [file...]',
      examples: ['grep -R "error" .', 'grep -n "TODO" file.txt'],
      category: 'text',
      difficulty: 'intermediate',
    },
  ])
}

function mockAdapter(config: AnyConfig) {
  ensureMockSeed()

  const method = (config.method || 'get').toLowerCase()
  const url = config.url || ''
  const pathWithQuery = url.startsWith('/') ? url : `/${url}`
  const path = pathWithQuery.split('?')[0]
  const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : config.data || {}
  const params = (config.params || {}) as Record<string, any>

  if (method === 'post' && path === '/auth/register') {
    const { username, email, password } = body
    if (!email || !password || !username) {
      return jsonError(config, 400, { error: 'Missing fields' })
    }
    const users = readLS<any[]>('mock_users', [])
    if (users.some((u) => u.email === email)) {
      return jsonError(config, 400, { error: 'User already exists' })
    }
    const id = users.length ? Math.max(...users.map((u) => u.id)) + 1 : 1
    users.push({ id, email, username, password })
    writeLS('mock_users', users)
    return jsonResponse(config, 200, { ok: true })
  }

  if (method === 'post' && path === '/auth/login') {
    const { email, username, password } = body
    let users = readLS<any[]>('mock_users', [])
    
    // Автоматически создаем тестового пользователя если его нет
    if (users.length === 0) {
      const testUser = {
        id: 'test-user-1',
        email: 'test@example.com',
        username: 'test',
        password: '123'
      }
      users.push(testUser)
      writeLS('mock_users', users)
    }
    
    const identifier = String(username || email || '').trim().toLowerCase()
    const user = users.find(
      (u) =>
        u.password === password &&
        (String(u.email || '').toLowerCase() === identifier || String(u.username || '').toLowerCase() === identifier)
    )
    if (!user) {
      return jsonError(config, 401, { error: 'Invalid email or password' })
    }
    return jsonResponse(config, 200, {
      access_token: 'mock-token',
      refresh_token: 'mock-refresh-token',
      user: { id: user.id, email: user.email, username: user.username },
    })
  }

  if (method === 'post' && path === '/auth/refresh') {
    return jsonResponse(config, 200, { access_token: 'mock-token' })
  }

  if (method === 'get' && path === '/auth/me') {
    // Возвращаем тестового пользователя
    return jsonResponse(config, 200, {
      id: 'test-user-1',
      email: 'test@example.com',
      username: 'test'
    })
  }

  if (method === 'get' && path === '/analytics/stats') {
    const remaining = readLS<Array<string | number>>('mock_flashcards_remaining', [])
    const allFlashcards = readLS<any[]>('mock_flashcards', [])
    const history = readLS<any[]>('mock_history', [])
    const total_cards = allFlashcards.length
    const due_today = remaining.length
    const total_reviews = history.length
    const correct = history.filter((h) => Boolean(h.correct)).length
    const success_rate = total_reviews ? Math.round((correct / total_reviews) * 100) : 0
    const average_ease = 2.5

    return jsonResponse(config, 200, {
      due_today,
      total_cards,
      mature_cards: Math.max(0, total_cards - due_today),
      total_reviews,
      success_rate,
      average_ease,
    })
  }

  if (method === 'get' && path === '/analytics/history') {
    const history = readLS<any[]>('mock_history', [])
    return jsonResponse(config, 200, history.slice(-50).reverse())
  }

  if (method === 'get' && path === '/analytics/dashboard') {
    const commands = readLS<any[]>('mock_commands', [])
    const history = readLS<any[]>('mock_history', [])
    const total_commands = commands.length
    const learned_commands = Math.max(0, total_commands - readLS<Array<string | number>>('mock_flashcards_remaining', []).length)
    const exercises_completed = readLS<Array<string | number>>('mock_exercises_completed', []).length
    const correct = history.filter((h) => Boolean(h.correct)).length
    const accuracy = history.length ? (correct / history.length) * 100 : 0
    return jsonResponse(config, 200, {
      total_commands,
      learned_commands,
      learning_progress: total_commands ? Math.round((learned_commands / total_commands) * 1000) / 10 : 0,
      exercises_completed,
      accuracy: Math.round(accuracy * 10) / 10,
      current_path: {
        id: 'mock-path-junior',
        slug: 'linux-junior-admin',
        title: 'Linux Junior Administrator',
        progress: { percentage: 35, completed_modules: [], completed_items: {}, last_activity: new Date().toISOString() },
      },
      recommended_action: 'Продолжить обучение',
      daily_challenge: { exists: true, is_completed: false, xp_reward: 80 },
      streak: { current: 3, longest: 7 },
      production_day: null,
    })
  }

  // ─── Mock: Learning Paths ───
  if (method === 'get' && (path === '/paths' || path === '/paths/')) {
    return jsonResponse(config, 200, [
      {
        id: 'mock-path-junior',
        slug: 'linux-junior-admin',
        title: 'Linux Junior Administrator',
        description: 'Полный путь от новичка до Junior-администратора.',
        level: 'junior',
        estimated_weeks: 6,
        is_active: true,
      },
      {
        id: 'mock-path-middle',
        slug: 'linux-middle-admin',
        title: 'Linux Middle Administrator',
        description: 'Углублённое администрирование: сети, безопасность, автоматизация.',
        level: 'middle',
        estimated_weeks: 10,
        is_active: false,
      },
      {
        id: 'mock-path-devops',
        slug: 'devops-practitioner',
        title: 'DevOps Practitioner',
        description: 'CI/CD, контейнеры, мониторинг и автоматизация инфраструктуры.',
        level: 'specialization_devops',
        estimated_weeks: 8,
        is_active: false,
      },
      {
        id: 'mock-path-troubleshooting',
        slug: 'troubleshooting-master',
        title: 'Troubleshooting Master',
        description: 'Диагностика сбоев, анализ логов, решение инцидентов под давлением.',
        level: 'specialization_troubleshooting',
        estimated_weeks: 6,
        is_active: false,
      },
      {
        id: 'mock-path-cyberdefense',
        slug: 'cyber-defense-analyst',
        title: 'Cyber Defense Analyst',
        description: 'Защита периметра, мониторинг угроз, анализ сетевого трафика и реагирование на инциденты.',
        level: 'specialization_cyberdefense',
        estimated_weeks: 12,
        is_active: false,
      },
    ])
  }
  if (method === 'get' && path === '/paths/active') {
    return jsonResponse(config, 200, {
      id: 'mock-path-junior',
      slug: 'linux-junior-admin',
      title: 'Linux Junior Administrator',
      progress: { percentage: 35, completed_modules: [], completed_items: {}, last_activity: new Date().toISOString() },
    })
  }
  const pathDetailMatch = path.match(/^\/paths\/([^/]+)$/)
  if (method === 'get' && pathDetailMatch && pathDetailMatch[1] !== 'active' && pathDetailMatch[1] !== 'progress') {
    const reqSlug = pathDetailMatch[1]
    const pathMeta: Record<string, { id: string; title: string; description: string; level: string; weeks: number; active: boolean }> = {
      'linux-junior-admin': { id: 'mock-path-junior', title: 'Linux Junior Administrator', description: 'Полный путь от новичка до Junior-администратора.', level: 'junior', weeks: 6, active: true },
      'linux-middle-admin': { id: 'mock-path-middle', title: 'Linux Middle Administrator', description: 'Углублённое администрирование: сети, безопасность, автоматизация.', level: 'middle', weeks: 10, active: false },
      'devops-practitioner': { id: 'mock-path-devops', title: 'DevOps Practitioner', description: 'CI/CD, контейнеры, мониторинг и автоматизация инфраструктуры.', level: 'specialization_devops', weeks: 8, active: false },
      'troubleshooting-master': { id: 'mock-path-troubleshooting', title: 'Troubleshooting Master', description: 'Диагностика сбоев, анализ логов, решение инцидентов под давлением.', level: 'specialization_troubleshooting', weeks: 6, active: false },
      'cybersecurity-blue-team': { id: 'mock-path-security', title: 'Кибербезопасность (Blue Team)', description: 'Защита периметра, обнаружение вторжений, реагирование на инциденты.', level: 'middle', weeks: 12, active: false },
      'cyber-defense-analyst': { id: 'mock-path-cyberdefense', title: 'Cyber Defense Analyst', description: 'Защита периметра, мониторинг угроз, анализ сетевого трафика и реагирование на инциденты.', level: 'specialization_cyberdefense', weeks: 12, active: false },
    }
    const meta = pathMeta[reqSlug] || pathMeta['linux-junior-admin']
    const isMiddle = reqSlug === 'linux-middle-admin'
    const isDevops = reqSlug === 'devops-practitioner'
    const isTroubleshooting = reqSlug === 'troubleshooting-master'
    const isSecurity = reqSlug === 'cybersecurity-blue-team'
    const isCyberDefense = reqSlug === 'cyber-defense-analyst'
    return jsonResponse(config, 200, {
      path: {
        id: meta.id,
        slug: reqSlug,
        title: meta.title,
        description: meta.description,
        level: meta.level,
        estimated_weeks: meta.weeks,
        is_active: meta.active,
      },
      modules: isMiddle
        ? [
            { id: 'mod-m1', order: 1, title: 'Сетевое администрирование', description: 'TCP/IP, маршрутизация, firewall.', estimated_hours: 8, content: { lab_scenarios: ['networking-iptables', 'networking-routes'], chaos_scenarios: ['chaos-network-partition'] } },
            { id: 'mod-m2', order: 2, title: 'Безопасность и харденинг', description: 'SELinux, AppArmor, аудит.', estimated_hours: 10, content: { lab_scenarios: ['security-selinux', 'security-ssh-hardening'], chaos_scenarios: ['chaos-privilege-escalation'] } },
            { id: 'mod-m3', order: 3, title: 'Автоматизация и CI/CD', description: 'Ansible, systemd-таймеры, пайплайны.', estimated_hours: 8, content: { lab_scenarios: ['automation-ansible', 'automation-systemd'], chaos_scenarios: [] } },
          ]
        : isDevops
        ? [
            { id: 'mod-d1', order: 1, title: 'Контейнеры и Docker', description: 'Образы, сети, volumes, compose.', estimated_hours: 8, content: { lab_scenarios: ['docker-basics', 'docker-compose'], chaos_scenarios: [] } },
            { id: 'mod-d2', order: 2, title: 'CI/CD пайплайны', description: 'GitLab CI, GitHub Actions, деплой.', estimated_hours: 10, content: { lab_scenarios: ['cicd-gitlab', 'cicd-deploy'], chaos_scenarios: ['chaos-deploy-fail'] } },
            { id: 'mod-d3', order: 3, title: 'Мониторинг и алертинг', description: 'Prometheus, Grafana, Alertmanager.', estimated_hours: 8, content: { lab_scenarios: ['monitoring-prometheus', 'monitoring-grafana'], chaos_scenarios: [] } },
          ]
        : isTroubleshooting
        ? [
            { id: 'mod-t1', order: 1, title: 'Анализ логов', description: 'journalctl, grep, awk для диагностики.', estimated_hours: 6, content: { lab_scenarios: ['logs-journalctl', 'logs-grep'], chaos_scenarios: ['chaos-service-crash'] } },
            { id: 'mod-t2', order: 2, title: 'Сетевая диагностика', description: 'netstat, ss, tcpdump, strace.', estimated_hours: 6, content: { lab_scenarios: ['network-debug', 'network-tcpdump'], chaos_scenarios: ['chaos-network-partition'] } },
          ]
        : isSecurity
        ? [
            { id: 'mod-s1', order: 1, title: 'Защита периметра', description: 'iptables, fail2ban, ufw.', estimated_hours: 8, content: { lab_scenarios: ['security-iptables', 'security-fail2ban'], chaos_scenarios: [] } },
            { id: 'mod-s2', order: 2, title: 'Обнаружение вторжений', description: 'auditd, AIDE, Suricata.', estimated_hours: 10, content: { lab_scenarios: ['security-auditd', 'security-aide'], chaos_scenarios: ['chaos-privilege-escalation'] } },
            { id: 'mod-s3', order: 3, title: 'Реагирование на инциденты', description: 'Сбор улик, изоляция, восстановление.', estimated_hours: 8, content: { lab_scenarios: ['incident-response', 'incident-forensics'], chaos_scenarios: ['chaos-data-breach'] } },
          ]
        : isCyberDefense
        ? [
            { id: 'mod-c1', order: 1, title: 'Базовая защита и харденинг (Junior)', description: 'Введение в безопасность Linux, базовая фильтрация трафика и ограничение доступа.', estimated_hours: 8, content: { lab_scenarios: ['security-iptables', 'security-ssh-hardening'], chaos_scenarios: [] } },
            { id: 'mod-c2', order: 2, title: 'Обнаружение вторжений и аудит (Middle)', description: 'Мониторинг системных событий, настройка систем обнаружения вторжений и логов.', estimated_hours: 10, content: { lab_scenarios: ['security-auditd', 'security-fail2ban'], chaos_scenarios: ['chaos-privilege-escalation'] } },
            { id: 'mod-c3', order: 3, title: 'Реагирование на инциденты и форензика (Senior)', description: 'Детектирование утечек данных, изоляция хостов, сбор улик в реальном времени.', estimated_hours: 12, content: { lab_scenarios: ['incident-response', 'incident-forensics'], chaos_scenarios: ['chaos-data-breach'] } },
          ]
        : [
            { id: 'mod-1', order: 1, title: 'Основы командной строки', description: 'Навигация и базовые команды.', estimated_hours: 6, content: { lab_scenarios: ['navigation-ls', 'files-cp'], chaos_scenarios: [] } },
          ],
      user_progress: {
        percentage: isMiddle ? 0 : 35,
        completed_modules: [],
        completed_items: {},
        last_activity: new Date().toISOString(),
      },
    })
  }
  const pathNextMatch = path.match(/^\/paths\/([^/]+)\/next$/)
  if (method === 'get' && pathNextMatch) {
    const nextSlug = pathNextMatch[1]
    const nextMap: Record<string, { path: string; module: string; next: { type: string; name: string; module_id: string }; message: string }> = {
      'linux-junior-admin': { path: 'Linux Junior Administrator', module: 'Основы командной строки', next: { type: 'lab', name: 'navigation-ls', module_id: 'mod-1' }, message: 'Продолжай модуль «Основы командной строки»' },
      'linux-middle-admin': { path: 'Linux Middle Administrator', module: 'Сетевое администрирование', next: { type: 'lab', name: 'networking-iptables', module_id: 'mod-m1' }, message: 'Продолжай модуль «Сетевое администрирование»' },
      'devops-practitioner': { path: 'DevOps Practitioner', module: 'Контейнеры и Docker', next: { type: 'lab', name: 'docker-basics', module_id: 'mod-d1' }, message: 'Начни с модуля «Контейнеры и Docker»' },
      'troubleshooting-master': { path: 'Troubleshooting Master', module: 'Анализ логов', next: { type: 'lab', name: 'logs-journalctl', module_id: 'mod-t1' }, message: 'Начни с модуля «Анализ логов»' },
      'cybersecurity-blue-team': { path: 'Кибербезопасность (Blue Team)', module: 'Защита периметра', next: { type: 'lab', name: 'security-iptables', module_id: 'mod-s1' }, message: 'Начни с модуля «Защита периметра»' },
      'cyber-defense-analyst': { path: 'Cyber Defense Analyst', module: 'Базовая защита и харденинг', next: { type: 'lab', name: 'security-iptables', module_id: 'mod-c1' }, message: 'Начни с модуля «Базовая защита и харденинг»' },
    }
    const nextInfo = nextMap[nextSlug] || nextMap['linux-junior-admin']
    return jsonResponse(config, 200, nextInfo)
  }
  if (method === 'post' && path === '/paths/progress/update') {
    return jsonResponse(config, 200, { message: 'Прогресс обновлён' })
  }

  // ─── Mock: Daily Challenges ───
  if (method === 'get' && (path === '/daily' || path === '/daily/')) {
    return jsonResponse(config, 200, {
      id: 'mock-daily-1',
      type: 'lab',
      item_id: 'navigation-ls',
      xp_reward: 80,
      is_completed: false,
    })
  }
  if (method === 'post' && path === '/daily/complete') {
    return jsonResponse(config, 200, {
      message: 'Отлично! +80 XP',
      xp_earned: 80,
      current_streak: 4,
      longest_streak: 7,
      new_total_xp: 1080,
    })
  }

  // ─── Mock: Production Day ───
  if (method === 'post' && path === '/production-day/start') {
    return jsonResponse(config, 200, {
      session_id: 'mock-prod-' + Date.now(),
      scenarios: [
        { id: 'junior/nginx-stopped', title: 'Nginx не стартует', completed: false },
        { id: 'junior/disk-full', title: 'Диск переполнен', completed: false },
        { id: 'middle/mysql-down', title: 'MySQL упал', completed: false },
        { id: 'middle/ssl-expired', title: 'SSL сертификат просрочен', completed: false },
        { id: 'senior/backup-failed', title: 'Резервное копирование не работает', completed: false },
        { id: 'senior/load-balancer', title: 'Load balancer настроен неправильно', completed: false },
        { id: 'middle/firewall-block', title: 'Firewall блокирует сервисы', completed: false },
        { id: 'junior/service-crash', title: 'Сервис падает при запуске', completed: false },
      ],
      message: 'Рабочий день начался! Инцидентов: 8. Время — 60 минут.',
      time_limit_minutes: 60,
    })
  }
  const prodCompleteMatch = path.match(/^\/production-day\/([^/]+)\/complete$/)
  if (method === 'post' && prodCompleteMatch) {
    return jsonResponse(config, 200, {
      message: 'Рабочий день завершён!',
      score: 75,
      xp_earned: 550,
      time_spent_minutes: 52,
      rating: 'Middle',
    })
  }

  if (method === 'get' && (path === '/flashcards/' || path === '/flashcards')) {
    const remainingIds = readLS<Array<string | number>>('mock_flashcards_remaining', [])
    const allFlashcards = readLS<any[]>('mock_flashcards', [])
    const remainingSet = new Set(remainingIds.map((x) => String(x)))
    const due = allFlashcards.filter((c) => remainingSet.has(String(c.id)))
    const cards = due.map((c) => ({
      id: String(c.id),
      question: c.question,
      question_ru: c.question_ru,
      answer: c.answer,
      answer_ru: c.answer_ru,
    }))

    return jsonResponse(config, 200, {
      deck_name: 'Linux Основы',
      cards,
      total: cards.length,
    })
  }

  if (method === 'get' && path === '/flashcards/due') {
    const remainingIds = readLS<Array<string | number>>('mock_flashcards_remaining', [])
    const allFlashcards = readLS<any[]>('mock_flashcards', [])

    const remainingSet = new Set(remainingIds.map((x) => String(x)))
    const skipReviewed = String(params.skip_reviewed || '').toLowerCase() === 'true'
    const level = String(params.level || '').toLowerCase()

    const due = allFlashcards.filter((c) => remainingSet.has(String(c.id)))
    const fresh = allFlashcards.filter((c) => !remainingSet.has(String(c.id)))

    const picked = (skipReviewed ? fresh : due).slice(0, 20)
    const cards = picked.map((c) => ({
      id: String(c.id),
      question: c.question,
      question_ru: c.question_ru,
      answer: c.answer,
      answer_ru: c.answer_ru,
      examples: Array.isArray(c.examples) ? c.examples : undefined,
    }))

    const titleLevel = level === 'middle' ? 'Middle' : level === 'senior' ? 'Senior' : 'Junior'
    return jsonResponse(config, 200, {
      deck_name: `Linux ${titleLevel}`,
      cards,
      total: cards.length,
    })
  }

  if (method === 'get' && path === '/flashcards/stats') {
    const remainingIds = readLS<Array<string | number>>('mock_flashcards_remaining', [])
    const allFlashcards = readLS<any[]>('mock_flashcards', [])
    const total_reviewed = allFlashcards.length
    const total_learned = Math.max(0, total_reviewed - remainingIds.length)
    const percentage = total_reviewed ? (total_learned / total_reviewed) * 100 : 0
    return jsonResponse(config, 200, {
      total_reviewed,
      total_learned,
      percentage,
    })
  }

  if (method === 'get' && path === '/commands/search') {
    const q = String(params.q || params.query || '').trim().toLowerCase()
    const items = readLS<any[]>('mock_commands', [])
    if (!q) return jsonResponse(config, 200, { items: [] })

    const filtered = items
      .filter((c) => {
        const id = String(c.id || '').toLowerCase()
        const title = String(c.title || '').toLowerCase()
        const titleRu = String(c.title_ru || '').toLowerCase()
        return id.includes(q) || title.includes(q) || titleRu.includes(q)
      })
      .slice(0, 8)

    return jsonResponse(config, 200, { items: filtered })
  }

  if (method === 'get' && (path === '/commands' || path === '/commands/')) {
    const items = readLS<any[]>('mock_commands', [])
    return jsonResponse(config, 200, items)
  }

  const commandMatch = path.match(/^\/commands\/([^/]+)$/)
  if (method === 'get' && commandMatch) {
    const id = String(commandMatch[1])
    const items = readLS<any[]>('mock_commands', [])
    const found = items.find((c) => String(c.id) === id)
    if (!found) {
      return jsonError(config, 404, { error: 'Command not found' })
    }
    return jsonResponse(config, 200, found)
  }

  const reviewMatch = path.match(/^\/flashcards\/([^/]+)\/review$/)
  if (method === 'post' && reviewMatch) {
    const id = String(reviewMatch[1])
    const quality = Number(body.quality)

    const remainingIds = readLS<Array<string | number>>('mock_flashcards_remaining', [])
    writeLS(
      'mock_flashcards_remaining',
      remainingIds.filter((x) => String(x) !== id)
    )

    const allFlashcards = readLS<any[]>('mock_flashcards', [])
    const card = allFlashcards.find((c) => String(c.id) === id)
    const history = readLS<any[]>('mock_history', [])
    history.push({
      command: card?.command || card?.question || String(id),
      correct: quality >= 2,
    })
    writeLS('mock_history', history)

    return jsonResponse(config, 200, { ok: true })
  }

  if (method === 'get' && (path === '/exercises' || path === '/exercises/')) {
    const exercises = readLS<any[]>('mock_exercises', [])
    const rawDifficulty = params.difficulty
    const difficulty = rawDifficulty ? String(rawDifficulty).toLowerCase() : ''
    const filtered = difficulty
      ? exercises.filter((e) => String(e?.difficulty || 'beginner').toLowerCase() === difficulty)
      : exercises

    const items = filtered.map((e) => ({
      id: String(e.id),
      command_id: String(e.command_id || e.id),
      task: String(e.description_ru || e.description || e.title_ru || e.title || ''),
      hint: e.hint ? String(e.hint) : undefined,
    }))
    return jsonResponse(config, 200, items)
  }

  const submitMatch = path.match(/^\/exercises\/([^/]+)\/submit$/)
  if (method === 'post' && submitMatch) {
    const id = String(submitMatch[1])
    const answer = String(body.answer || '')
    if (!answer.trim()) {
      return jsonError(config, 400, { error: 'Solution is empty' })
    }
    const completed = readLS<Array<string | number>>('mock_exercises_completed', [])
    if (!completed.some((x) => String(x) === id)) {
      completed.push(id)
      writeLS('mock_exercises_completed', completed)
    }
    return jsonResponse(config, 200, {
      is_correct: true,
      expected: '',
      message: 'Correct!',
    })
  }

  if (method === 'post' && path === '/ai/explain') {
    const now = Date.now()
    const windowMs = 60_000
    const limit = 5
    const calls = readLS<number[]>('mock_ai_calls', []).filter((t) => now - t < windowMs)
    if (calls.length >= limit) {
      return jsonError(config, 429, { error: 'Rate limit exceeded' })
    }
    calls.push(now)
    writeLS('mock_ai_calls', calls)
    const cmd = String(body.command || '')
    return jsonResponse(config, 200, {
      explanation: `Mock AI explanation for: ${cmd}\n\nTip: set VITE_MOCK_API=false to use the real backend.`,
    })
  }

  // ─── Эндпоинты песочницы ───

  const mockLabs = [
    { name: 'lab-basics', title: 'Базовые команды Linux', type: 'lab' as const, difficulty: 'beginner', description_preview: 'cd, ls, cat, chmod — навигация и права доступа.' },
    { name: 'lab-grep-find', title: 'Поиск с grep и find', type: 'lab' as const, difficulty: 'beginner', description_preview: 'Фильтрация вывода, регулярные выражения, поиск файлов.' },
    { name: 'lab-processes', title: 'Управление процессами', type: 'lab' as const, difficulty: 'intermediate', description_preview: 'ps, top, kill, nice — диагностика и управление нагрузкой.' },
    { name: 'lab-docker-net', title: 'Docker и сети', type: 'lab' as const, difficulty: 'intermediate', description_preview: 'Контейнеры, volumes, bridge-сети, compose.' },
    { name: 'lab-nginx-ssl', title: 'nginx + SSL терминация', type: 'lab' as const, difficulty: 'intermediate', description_preview: 'Настройка виртуальных хостов, сертификаты Let\'s Encrypt.' },
    { name: 'lab-k8s-deploy', title: 'Kubernetes: деплоймент', type: 'lab' as const, difficulty: 'advanced', description_preview: 'Pod, Deployment, Service, Ingress — запуск приложения в кластере.' },
    { name: 'lab-selinux', title: 'SELinux политики', type: 'lab' as const, difficulty: 'advanced', description_preview: 'Контексты, bool-переменные, кастомные модули.' },
    { name: 'lab-terraform', title: 'Terraform: инфраструктура', type: 'lab' as const, difficulty: 'advanced', description_preview: 'IaC: провайдеры, state, модульность, remote backend.' },
  ]
  if (method === 'get' && path === '/sandbox/labs') {
    const level = String(params.level || '')
    const mapLevel: Record<string, string> = { junior: 'beginner', middle: 'intermediate', senior: 'advanced' }
    const wantDifficulty = mapLevel[level] || ''
    const filtered = wantDifficulty ? mockLabs.filter((s) => s.difficulty === wantDifficulty) : mockLabs
    return jsonResponse(config, 200, filtered)
  }

  const mockChaos = [
    { name: 'chaos-perms', title: '[Chaos] Сломались права доступа', type: 'chaos' as const, difficulty: 'beginner', description_preview: 'Сайт отдаёт 403: найдите и исправьте права на файлы.' },
    { name: 'chaos-nginx-502', title: '[Chaos] Сломанный nginx — конфиг', type: 'chaos' as const, difficulty: 'beginner', description_preview: 'Сайт отдаёт 502: ошибка в upstream, почините конфиг.' },
    { name: 'chaos-disk-full', title: '[Chaos] Утечка диска', type: 'chaos' as const, difficulty: 'intermediate', description_preview: 'Контейнер падает: диагностика заполнения диска и очистка.' },
    { name: 'chaos-oom', title: '[Chaos] OOM killer', type: 'chaos' as const, difficulty: 'intermediate', description_preview: 'Процесс убивается по памяти: найдите «жирного» потребителя.' },
    { name: 'chaos-network', title: '[Chaos] Проблемы с сетью', type: 'chaos' as const, difficulty: 'intermediate', description_preview: 'Пакеты не доходят: маршрутизация, DNS, firewall.' },
    { name: 'chaos-swarm', title: '[Chaos] Расщеплённый кластер Swarm', type: 'chaos' as const, difficulty: 'advanced', description_preview: 'Ноды не видят друг друга: сеть и сертификаты — почините кворум.' },
    { name: 'chaos-certs', title: '[Chaos] Просроченные сертификаты', type: 'chaos' as const, difficulty: 'advanced', description_preview: 'Все сервисы отвалились по TLS: ротация и trust-стор.' },
    { name: 'chaos-etcd', title: '[Chaos] etcd потеря кворума', type: 'chaos' as const, difficulty: 'advanced', description_preview: 'Kubernetes API недоступен: восстановите etcd-кластер.' },
  ]
  if (method === 'get' && path === '/sandbox/chaos') {
    const level = String(params.level || '')
    const mapLevel: Record<string, string> = { junior: 'beginner', middle: 'intermediate', senior: 'advanced' }
    const wantDifficulty = mapLevel[level] || ''
    const filtered = wantDifficulty ? mockChaos.filter((s) => s.difficulty === wantDifficulty) : mockChaos
    return jsonResponse(config, 200, filtered)
  }

  if (method === 'get' && path === '/sandbox/blue-team') {
    return jsonResponse(config, 200, [
      {
        theme: "Анализ сетевой безопасности",
        scenarios: [
          { name: "security-iptables", title: "Настройка файрвола iptables", difficulty: "intermediate", description_preview: "Базовые правила фильтрации, порты, NAT." },
          { name: "security-fail2ban", title: "Защита от брутфорса с Fail2Ban", difficulty: "intermediate", description_preview: "Парсинг логов, динамический бан хостов." }
        ]
      },
      {
        theme: "Аудит и контроль целостности",
        scenarios: [
          { name: "security-auditd", title: "Настройка подсистемы auditd", difficulty: "advanced", description_preview: "Аудит доступа к файлам, запуск команд, правила логов." },
          { name: "security-aide", title: "Контроль целостности файлов (AIDE)", difficulty: "advanced", description_preview: "Создание хэш-базы, детекция изменений ядра." }
        ]
      }
    ])
  }

  if (method === 'post' && path === '/sandbox/create') {
    const sandboxType = String(body.type || 'free')
    const scenario = body.scenario_id ? String(body.scenario_id) : body.scenario ? String(body.scenario) : undefined
    const sessionId = 'mock-session-' + Date.now()
    return jsonResponse(config, 200, {
      session_id: sessionId,
      ws_url: `wss://ws.postman-echo.com/raw`, // Публичный WebSocket сервер для тестов
      status: 'success',
      message: `Sandbox created (${sandboxType}${scenario ? '/' + scenario : ''})`,
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })
  }

  const sandboxCheckMatch = path.match(/^\/sandbox\/check\/(.+)$/)
  if (method === 'post' && sandboxCheckMatch) {
    return jsonResponse(config, 200, {
      success: true,
      output: 'Mock: All checks passed!',
      xp_earned: 50,
    })
  }

  const sandboxHintMatch = path.match(/^\/sandbox\/([^/]+)\/hint$/)
  if (method === 'post' && sandboxHintMatch) {
    const errorOutput = String(body.error_output || '').trim()
    if (!errorOutput) return jsonError(config, 400, { error: 'error_output is empty' })
    return jsonResponse(config, 200, {
      hint: `Mock: посмотри на «${errorOutput.slice(0, 80)}» — проверь синтаксис команды и права доступа.`,
    })
  }

  const sandboxExplainMatch = path.match(/^\/sandbox\/([^/]+)\/explain$/)
  if (method === 'post' && sandboxExplainMatch) {
    return jsonResponse(config, 200, {
      explanation:
        'Mock: развёрнутое объяснение. Тьютор анализирует историю команд в Redis и подсказывает, куда смотреть дальше. Подключите реальный бэкенд для GigaChat.',
    })
  }

  const sandboxSummaryMatch = path.match(/^\/sandbox\/([^/]+)\/summary$/)
  if (method === 'post' && sandboxSummaryMatch) {
    return jsonResponse(config, 200, {
      summary: 'Mock: отличная работа! Задание выполнено, основные команды применены верно. На Middle стоит потренировать диагностику сети.',
    })
  }

  const sandboxDestroyMatch = path.match(/^\/sandbox\/destroy\/(.+)$/)
  if (method === 'delete' && sandboxDestroyMatch) {
    return jsonResponse(config, 200, {
      status: 'success',
      message: 'Sandbox destroyed',
    })
  }

  return jsonError(config, 404, { error: `Mock endpoint not found: ${method.toUpperCase()} ${path}` })
}

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  adapter: MOCK_API ? (mockAdapter as any) : undefined, // Используем mock только если включен
})

console.log('🔧 API initialized with real endpoints, mock disabled:', MOCK_API)

api.interceptors.request.use((config: any) => {
  console.log('🔧 Request:', config.method?.toUpperCase(), config.url, 'Mock mode:', MOCK_API)
  
  if (!MOCK_API) {
    const pageIsHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:'
    const base = String(config.baseURL || '')
    if (pageIsHttps && base.startsWith('http://')) {
      config.baseURL = `https://${base.slice('http://'.length)}`
    }

    const url = String(config.url || '')
    if (pageIsHttps && url.startsWith('http://')) {
      config.url = `https://${url.slice('http://'.length)}`
    }
  }

  const token = getAccessToken()
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Флаг для предотвращения множественных запросов на обновление
let isRefreshing = false
let refreshSubscribers: Array<(token: string) => void> = []

function subscribeTokenRefresh(callback: (token: string) => void) {
  refreshSubscribers.push(callback)
}

function onTokenRefreshed(newToken: string) {
  refreshSubscribers.forEach((callback) => callback(newToken))
  refreshSubscribers = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config || {}
    const status = error?.response?.status

    // Обработка SSL ошибок
    if (error.code === 'ERR_CERT_AUTHORITY_INVALID' || error.message?.includes('CERT_AUTHORITY_INVALID')) {
      console.error('🔐 SSL Certificate Error:', {
        url: error.config?.url,
        baseURL: error.config?.baseURL,
        message: 'SSL сертификат сервера недействителен'
      })
      // Добавляем дополнительную информацию в error для обработки в UI
      error.isSSLError = true
      error.sslDetails = 'Сертификат сервера panel.mylink-tech-website.ru недействителен или самоподписан'
      return Promise.reject(error)
    }

    // Если не 401 или в режиме мока, сразу отклоняем
    if (MOCK_API || status !== 401) {
      return Promise.reject(error)
    }

    function forceLogout() {
      clearAuthTokens()
      useAuthStore.getState().syncFromStorage()
    }

    // Уже повторяли после обновления — выход
    if ((originalRequest as any)._retry) {
      forceLogout()
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
      return Promise.reject(error)
    }

    // Пробуем обновить токен
    const refreshToken = getRefreshToken()
    if (!refreshToken) {
      forceLogout()
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
      return Promise.reject(error)
    }

    // Если уже обновляем, ставим запрос в очередь
    if (isRefreshing) {
      return new Promise((resolve) => {
        subscribeTokenRefresh((newToken: string) => {
          originalRequest.headers = originalRequest.headers || {}
          originalRequest.headers.Authorization = `Bearer ${newToken}`
          resolve(api(originalRequest))
        })
      })
    }

    isRefreshing = true
    ;(originalRequest as any)._retry = true

    try {
      const newAccessToken = await refreshAccessToken()
      if (!newAccessToken) {
        throw new Error('No access token in refresh response')
      }

      useAuthStore.getState().setAuth({ token: newAccessToken, refreshToken: getRefreshToken() })
      onTokenRefreshed(newAccessToken)
      isRefreshing = false

      // Повторяем исходный запрос с новым токеном
      originalRequest.headers = originalRequest.headers || {}
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
      return api(originalRequest)
    } catch (refreshError) {
      // Гонка вкладок: другой таб уже обновил refresh-токен в хранилище.
      const latestRefresh = getRefreshToken()
      if (latestRefresh && latestRefresh !== refreshToken) {
        try {
          const retried = await refreshAccessToken()
          if (retried) {
            isRefreshing = false
            useAuthStore.getState().setAuth({ token: retried, refreshToken: getRefreshToken() })
            onTokenRefreshed(retried)
            originalRequest.headers = originalRequest.headers || {}
            originalRequest.headers.Authorization = `Bearer ${retried}`
            return api(originalRequest)
          }
        } catch {
          /* идём в общий разлогин ниже */
        }
      }
      isRefreshing = false
      refreshSubscribers = []
      forceLogout()
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
      return Promise.reject(refreshError)
    }
  }
)

// ─── Хелперы API песочницы ───

export type SandboxScenario = {
  id: string
  name: string
  title: string
  type?: 'lab' | 'chaos' | 'security'
  difficulty?: string
  description_preview?: string | null
  description?: string | null
  theme?: string
}

export type BlueTeamScenario = {
  id: string
  name: string
  title: string
  difficulty: string
  description_preview?: string | null
}

export type BlueTeamTheme = {
  theme: string
  scenarios: BlueTeamScenario[]
}

export type SandboxCreateResponse = {
  session_id: string
  ws_url: string
  status: string
  message: string
  expires_at: string
}

export type SandboxCheckResponse = {
  success: boolean
  output: string
  xp_earned: number
  /** AI-объяснение ошибки от бэка (приходит с /sandbox/check, может быть null). */
  explanation?: string | null
}

function apiDebugEnabled(): boolean {
  if (import.meta.env.DEV) return true
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem('debug_requests') === 'true'
  } catch {
    return false
  }
}

function redactAuthHeader(headers: any): any {
  if (!headers || typeof headers !== 'object') return headers
  const copy: Record<string, unknown> = { ...(headers as any) }
  if ('Authorization' in copy) copy.Authorization = '[REDACTED]'
  if ('authorization' in copy) copy.authorization = '[REDACTED]'
  return copy
}

function apiLog(scope: string, method: string, path: string, body?: any, extra?: any): void {
  if (!apiDebugEnabled()) return
  const payload = body === undefined ? undefined : safeJsonStringify(body)
  const meta = extra ? safeJsonStringify(extra) : undefined
  // eslint-disable-next-line no-console
  console.log(`[${scope}] ${method} ${path}`, payload ? { body: body } : {}, meta ? { meta: extra } : {})
}

function apiLogError(scope: string, method: string, path: string, error: any, body?: any): void {
  if (!apiDebugEnabled()) return
  const status = error?.response?.status
  const data = error?.response?.data
  // eslint-disable-next-line no-console
  console.error(`[${scope}] ERROR ${method} ${path}`, {
    status,
    data,
    body,
  })
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function sandboxLog(method: string, path: string, body?: any): void {
  apiLog('SANDBOX', method, path, body)
}

function sandboxLogError(_method: string, _path: string, error: any): void {
  if (import.meta.env.DEV) {
    console.error('[SANDBOX ERROR] status:', error?.response?.status)
  }
}

function safeJsonStringify(value: any): string {
  const seen = new WeakSet()
  return JSON.stringify(
    value,
    (_key, val) => {
      if (typeof val === 'bigint') return String(val)
      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) return '[Circular]'
        seen.add(val)
      }
      return val
    },
    0,
  )
}

// Фронт хранит difficulty как 'beginner'|'intermediate'|'advanced',
// но бэкенд API ожидает ?level=junior|middle|senior
const DIFFICULTY_TO_API_LEVEL: Record<string, string> = {
  beginner:     'junior',
  intermediate: 'middle',
  advanced:     'senior',
}
function toApiLevel(level?: string): string | undefined {
  if (!level) return undefined
  return DIFFICULTY_TO_API_LEVEL[level] ?? level
}

function normalizeSandboxScenarios(list: any, fallback: { difficulty?: string; type?: SandboxScenario['type'] }): SandboxScenario[] {
  const arr = Array.isArray(list) ? list : []
  return arr.map((x: any) => ({
    ...x,
    id: String(x?.id ?? ''),
    name: String(x?.name ?? x?.slug ?? x?.id ?? ''),
    title: String(x?.title ?? x?.name ?? ''),
    difficulty: normalizeScenarioDifficulty(x?.difficulty) ?? normalizeScenarioDifficulty(fallback.difficulty),
    type: (x?.type as any) ?? fallback.type,
  }))
}

export const sandboxApi = {
  getLabs: (level?: string) => {
    const apiLevel = toApiLevel(level)
    const path = apiLevel ? `/sandbox/labs?level=${encodeURIComponent(apiLevel)}` : '/sandbox/labs'
    sandboxLog('GET', path)
    return api.get<SandboxScenario[]>(path)
      .then((r) => {
        const fallbackDifficulty =
          level && typeof level === 'string'
            ? level
            : apiLevel === 'junior'
              ? 'beginner'
              : apiLevel === 'middle'
                ? 'intermediate'
                : apiLevel === 'senior'
                  ? 'advanced'
                  : undefined
        return normalizeSandboxScenarios(r.data, { difficulty: fallbackDifficulty, type: 'lab' })
      })
      .catch(err => { sandboxLogError('GET', path, err); throw err })
  },

  getChaos: (level?: string) => {
    const apiLevel = toApiLevel(level)
    const path = apiLevel ? `/sandbox/chaos?level=${encodeURIComponent(apiLevel)}` : '/sandbox/chaos'
    sandboxLog('GET', path)
    return api.get<SandboxScenario[]>(path)
      .then((r) => {
        const fallbackDifficulty =
          level && typeof level === 'string'
            ? level
            : apiLevel === 'junior'
              ? 'beginner'
              : apiLevel === 'middle'
                ? 'intermediate'
                : apiLevel === 'senior'
                  ? 'advanced'
                  : undefined
        return normalizeSandboxScenarios(r.data, { difficulty: fallbackDifficulty, type: 'chaos' })
      })
      .catch(err => { sandboxLogError('GET', path, err); throw err })
  },

  getBlueTeam: () => {
    sandboxLog('GET', '/sandbox/blue-team')
    return api.get<BlueTeamTheme[]>('/sandbox/blue-team')
      .then((r) => {
        const themes = Array.isArray(r.data) ? r.data : []
        return themes.map((t) => ({
          ...t,
          scenarios: Array.isArray(t?.scenarios)
            ? t.scenarios.map((s: any) => ({
                ...s,
                difficulty: normalizeScenarioDifficulty(s?.difficulty),
              }))
            : [],
        })) as BlueTeamTheme[]
      })
      .catch(err => { sandboxLogError('GET', '/sandbox/blue-team', err); throw err })
  },

  create: async (
    type: 'free' | 'lab' | 'chaos' | 'security' | 'rws',
    scenario?: string,
    options?: { weakThemes?: boolean; customData?: any }, // <-- добавили customData
  ): Promise<SandboxCreateResponse> => {
    const body: Record<string, unknown> = { type }
    if (type !== 'free' && typeof scenario !== 'undefined' && scenario !== '') body.scenario = scenario
    if (options?.weakThemes) body.weak_themes = true
    if (options?.customData) Object.assign(body, options.customData) // <-- прокидываем скрипты
    
    sandboxLog('POST', '/sandbox/create', body)
    const response = await api.post<SandboxCreateResponse>('/sandbox/create', body)
    const data = response.data as any
    if (data && typeof data.error === 'string' && !data.session_id) {
      const e: any = new Error(data.error)
      e.isBusinessError = true
      throw e
    }
    return response.data
  },
  getRws: async (): Promise<Array<{ id: string; name: string; description?: string; level?: string; themes?: string[] }>> => {
    sandboxLog('GET', '/sandbox/rws')
    const response = await api.get('/sandbox/rws')
    return Array.isArray(response.data) ? response.data : []
  },

  check: async (sessionId: string): Promise<SandboxCheckResponse> => {
    sandboxLog('POST', `/sandbox/check/${sessionId}`)
    const response = await api.post(`/sandbox/check/${sessionId}`)
    const normalized = normalizeSandboxCheckResponse(response.data)
    console.log('[sandboxApi.check]', sessionId, { raw: response.data, normalized })
    return normalized
  },

  destroy: async (sessionId: string): Promise<any> => {
    // Только реальный бэкенд - никакого fallback
    sandboxLog('DELETE', `/sandbox/destroy/${sessionId}`)
    const response = await api.delete(`/sandbox/destroy/${sessionId}`)
    return response.data
  },

  /** Готова ли среда: true/false, null при ошибке сети. */
  ready: async (sessionId: string): Promise<boolean | null> => {
    try {
      const r = await api.get<{ ready?: boolean }>(`/sandbox/ready/${sessionId}`)
      return !!r.data?.ready
    } catch {
      return null
    }
  },

  /**
   * Short-lived (5 min) WS token with embedded session_id.
   * Required for WebSocket: /api/sandbox/<session_id>/ws-token.
   * Regular access token has no session_id - WS will reject it.
   */
  getWsToken: async (sessionId: string): Promise<string> => {
    const sid = encodeURIComponent(sessionId)
    sandboxLog('POST', `/sandbox/${sid}/ws-token`)
    const response = await api.post<{ ws_token: string }>(`/sandbox/${sid}/ws-token`)
    const token = response?.data?.ws_token
    if (!token) {
      throw new Error('ws_token missing in response')
    }
    return token
  },

  tutorHint: async (sessionId: string, errorOutput: string): Promise<{ hint: string }> => {
    const sid = encodeURIComponent(sessionId)
    sandboxLog('POST', `/sandbox/${sid}/hint`, { error_output: errorOutput })
    const response = await api.post<{ hint: string }>(`/sandbox/${sid}/hint`, {
      error_output: errorOutput,
    })
    return response.data
  },

  tutorExplain: async (sessionId: string, errorOutput?: string): Promise<Record<string, string>> => {
    const sid = encodeURIComponent(sessionId)
    const body = errorOutput?.trim() ? { error_output: errorOutput.trim() } : {}
    sandboxLog('POST', `/sandbox/${sid}/explain`, body)
    const response = await api.post<Record<string, string>>(`/sandbox/${sid}/explain`, body)
    return response.data
  },

  tutorSummary: async (sessionId: string): Promise<Record<string, string>> => {
    const sid = encodeURIComponent(sessionId)
    sandboxLog('POST', `/sandbox/${sid}/summary`)
    const response = await api.post<Record<string, string>>(`/sandbox/${sid}/summary`)
    return response.data
  },
}

// ─── Learning Paths / Daily / Production Day ───

export type LearningPath = {
  id: string
  slug: string
  title: string
  description?: string
  level: 'junior' | 'middle' | 'senior' | string
  estimated_weeks?: number
  is_active?: boolean
}

export type PathProgress = {
  percentage: number
  completed_modules?: string[]
  completed_items?: Record<string, boolean>
  last_activity?: string
}

export type PathModule = {
  id: string
  order: number
  title: string
  description?: string
  estimated_hours?: number
  content?: { lab_scenarios?: { id: string; title: string }[]; chaos_scenarios?: { id: string; title: string }[] }
}

export type PathDetails = {
  path: LearningPath
  modules: PathModule[]
  user_progress: PathProgress
}

export type ActivePath = LearningPath & { progress: PathProgress }

export type PathNext = {
  path: string
  current_module: string
  next: { type?: 'lab' | 'chaos' | 'exercise'; id: string; name: string; module_id?: string; description?: string }
  message: string
}

export type DailyChallenge = {
  id: string
  type: 'lab' | 'chaos' | 'exercise'
  item_id: string
  xp_reward: number
  is_completed: boolean
}

export type DailyCompleteResponse = {
  message: string
  xp_earned: number
  current_streak: number
  longest_streak: number
  new_total_xp: number
}

export type ProductionDayScenario = {
  id: string
  name?: string
  title: string
  description?: string | null
  completed: boolean
}

export type ProductionDaySession = {
  session_id: string
  scenarios: ProductionDayScenario[]
  message: string
  time_limit_minutes: number
}

export type ProductionDayResult = {
  message: string
  score: number
  xp_earned: number
  time_spent_minutes: number
  rating: 'Junior' | 'Middle' | 'Senior' | string
}

export type DashboardStats = {
  total_commands: number
  learned_commands: number
  learning_progress: number
  exercises_completed: number
  accuracy: number
  current_path?: ActivePath | null
  recommended_action?: string
  daily_challenge?: { exists: boolean; is_completed: boolean; xp_reward: number } | null
  streak?: { current: number; longest: number }
  production_day?: {
    session_id: string
    is_completed: boolean
    score: number
    scenarios_count: number
  } | null
}

// ─── Auth API ───

export const authApi = {
  register: (data: { username: string; email: string; password: string }) =>
    api.post<{ message: string; user: any; access_token: string; refresh_token: string }>('/auth/register', data).then((r) => r.data),
  login: (data: { email: string; password: string; remember_me?: boolean }) =>
    api.post<{ message: string; user: any; access_token: string; refresh_token: string }>('/auth/login', data).then((r) => r.data),
  refresh: (refreshToken: string) =>
    api.post<{ access_token: string }>('/auth/refresh', {}, { headers: { Authorization: `Bearer ${refreshToken}` } }).then((r) => r.data),
  me: () =>
    api.get<{ id: string; username: string; email: string; current_level: string; xp: number }>('/auth/me').then((r) => r.data),
}

// ─── Flashcards API ───

export type Flashcard = {
  id: string
  command_id: string
  question: string
  answer: string
  examples?: string[]
}

export type FlashcardDueResponse = {
  deck_name: string
  total: number
  cards: Flashcard[]
}

export type FlashcardReviewResponse = {
  message: string
  next_review: string
}

export type FlashcardStats = {
  total_reviewed: number
  total_learned: number
  percentage: number
}

export const flashcardsApi = {
  getDue: (params?: { difficulty?: string; category?: string; limit?: number; skip_reviewed?: boolean }) =>
    api.get<FlashcardDueResponse>('/flashcards/due', { params }).then((r) => r.data),
  review: (id: string, quality: number) =>
    api.post<FlashcardReviewResponse>(`/flashcards/${id}/review`, { quality }).then((r) => r.data),
  getStats: () =>
    api.get<FlashcardStats>('/flashcards/stats').then((r) => r.data),
}

// ─── Exercises API ───

export type ExerciseOption = {
  text: string
  correct: boolean
}

export type Exercise = {
  id: string
  command_id: string
  task: string
  hint: string
  category: string
  difficulty: string
  type: 'multiple_choice' | 'open'
  options?: ExerciseOption[]
  doc_link?: string | null
}

export type ExerciseSubmitResponse = {
  is_correct: boolean
  message: string
  explanation: string
  feedback?: { message: string; correct: string } | null
}

export type ExerciseCategory = {
  key: string
  count: number
}

export const exercisesApi = {
  getAll: (params?: { difficulty?: string; category?: string; page?: number; limit?: number }) =>
    api.get<{ items: Exercise[]; total: number; page: number; limit: number }>('/exercises', { params }).then((r) => r.data),
  getCategories: () =>
    api.get<ExerciseCategory[]>('/exercises/categories').then((r) => r.data),
  submit: (id: string, answer: { selected?: string; answer?: string }) =>
    api.post<ExerciseSubmitResponse>(`/exercises/${id}/submit`, answer).then((r) => r.data),
  getHint: (id: string, level?: number) =>
    api.get<{ hint: string }>(`/exercises/${id}/hint`, { params: { level } }).then((r) => r.data),
}

// ─── Analytics API ───

export type AnalyticsHistoryItem = {
  command: string
  correct: boolean
}

export type AnalyticsCategoryProgress = {
  category: string
  total: number
  correct: number
  percentage: number
}

export type DailyProgressItem = {
  date: string
  count: number
}

export const analyticsApi = {
  getDashboard: () =>
    api.get<DashboardStats>('/analytics/dashboard').then((r) => r.data),
  getStats: () =>
    api.get<{ due_today: number; total_reviews: number; success_rate: number; average_ease: number }>('/analytics/stats').then((r) => r.data),
  getHistory: () =>
    api.get<AnalyticsHistoryItem[]>('/analytics/history').then((r) => r.data),
  getProgress: () =>
    api.get<{ daily_progress: DailyProgressItem[] }>('/analytics/progress').then((r) => r.data),
  getCategoriesProgress: () =>
    api.get<AnalyticsCategoryProgress[]>('/analytics/categories-progress').then((r) => r.data),
  getWeeklyPlan: () =>
    api.get<{ text?: string; themes?: string[] }>('/analytics/weekly-plan').then((r) => r.data),
}

// ─── Learning Paths API ───

export const PATH_SLUGS = {
  blueTeam: 'cyber-defense-analyst',
} as const

function readPathSlugFromLocation(): string | undefined {
  if (typeof window === 'undefined') return undefined
  try {
    const fromQuery = new URLSearchParams(window.location.search).get('path')?.trim()
    if (fromQuery) return fromQuery
    // Если мы находимся на странице пути (/learning/<slug> или /paths/<slug>) — берём slug оттуда
    const match = window.location.pathname.match(/\/(?:learning|paths)\/([^/?#]+)/)
    return match?.[1]?.trim() || undefined
  } catch {
    return undefined
  }
}

async function resolvePathSlugForProgress(pathSlug?: string | null): Promise<string | undefined> {
  // 1. Явно переданный slug — самый надёжный источник.
  const explicit = pathSlug?.trim()
  if (explicit) return explicit

  // 2. Контекст текущего URL (query ?path= или сегмент пути).
  const fromLocation = readPathSlugFromLocation()
  if (fromLocation) return fromLocation

  // 3. Последний фолбэк — активный путь. Может быть неоднозначным
  //    (бэкенд вернёт «самый прогрессирующий»), поэтому используем только когда контекста нет.
  try {
    const active = await api.get<ActivePath>('/paths/active').then((r) => r.data)
    const slug = active?.slug?.trim()
    if (!slug) {
      console.warn('[pathsApi] Не удалось определить path_slug: нет явного slug, URL-контекста и активного пути')
    }
    return slug || undefined
  } catch {
    console.warn('[pathsApi] Не удалось определить path_slug: запрос /paths/active завершился ошибкой')
    return undefined
  }
}

export const pathsApi = {
  list: () => api.get<LearningPath[]>('/paths').then((r) => r.data),
  detail: (slug: string) => api.get<PathDetails>(`/paths/${slug}`).then((r) => r.data),
  active: () => api.get<ActivePath>('/paths/active').then((r) => r.data),
  next: (slug: string) =>
    api.get<PathNext>(`/paths/${slug}/next`).then((r) => r.data),
  updateProgress: async (type: 'lab' | 'chaos' | 'exercise', itemId: string, pathSlug?: string) => {
    const slug = await resolvePathSlugForProgress(pathSlug)
    const body: { type: 'lab' | 'chaos' | 'exercise'; item_id: string; path_slug?: string } = {
      type,
      item_id: itemId,
    }
    if (slug) body.path_slug = slug
    else console.warn('[pathsApi] updateProgress без path_slug — бэкенд выберет путь автоматически (возможна неоднозначность)', body)
    console.log('[pathsApi] POST /paths/progress/update body:', body)
    return api.post<{ message: string }>('/paths/progress/update', body).then((r) => r.data)
  },
}

export const dailyApi = {
  get: () => api.get<DailyChallenge>('/daily').then((r) => r.data),
  complete: (challengeId: string) =>
    api.post<DailyCompleteResponse>('/daily/complete', { challenge_id: challengeId }).then((r) => r.data),
}

export const productionDayApi = {
  start: () => api.post<ProductionDaySession>('/production-day/start', {}).then((r) => r.data),
  complete: (sessionId: string) =>
    api.post<ProductionDayResult>(`/production-day/${sessionId}/complete`, {}).then((r) => r.data),
}

// ─────────────────────────────────────────────────────────────────────────────
// Generator scenarios (ТЗ: /api/generator/* with JWT)
// ─────────────────────────────────────────────────────────────────────────────

export type GeneratorLevel = 'junior' | 'middle' | 'senior'

export type GeneratorPrimitive = {
  id: string
  name: string
  description: string
  level: GeneratorLevel
  themes: string[]
}

export type GeneratorCreateRequest = {
  level: GeneratorLevel
  themes?: string[]
  primitives?: string[]
  validate?: boolean
}

export type GeneratorCreateResponse = {
  message: string
  description: string
  path?: string
  sandbox_type?: string
  scripts?: Record<string, string>
}

/** GET /generator/primitives отсутствует на сервере (404), create может работать */
export class GeneratorPrimitivesUnavailableError extends Error {
  readonly status = 404

  constructor() {
    super('Generator primitives endpoint not found')
    this.name = 'GeneratorPrimitivesUnavailableError'
  }
}

const GENERATOR_PRIMITIVE_PATHS = ['/generator/primitives', '/primitives'] as const

async function fetchGeneratorPrimitives<T extends GeneratorPrimitive>(): Promise<T[]> {
  const envPath = String(env?.VITE_GENERATOR_PRIMITIVES_PATH || '').trim()
  const paths: string[] = envPath
    ? [envPath.startsWith('/') ? envPath : `/${envPath}`]
    : [...GENERATOR_PRIMITIVE_PATHS]

  let lastStatus: number | undefined
  for (const path of paths) {
    try {
      const r = await api.get<T[]>(path)
      return Array.isArray(r.data) ? r.data : []
    } catch (err: any) {
      lastStatus = err?.response?.status
      if (lastStatus === 404) continue
      throw err
    }
  }
  if (lastStatus === 404) throw new GeneratorPrimitivesUnavailableError()
  throw new Error('Failed to load generator primitives')
}

export const generatorApi = {
  getPrimitives: () => fetchGeneratorPrimitives<GeneratorPrimitive>(),
  create: (body: GeneratorCreateRequest) => {
    const payload: Record<string, unknown> = {
      level: body.level,
      validate: body.validate === true,
      include_scripts: true,
    }
    if (body.themes?.length) payload.themes = body.themes
    if (body.primitives?.length) payload.primitives = body.primitives
    apiLog('GENERATOR', 'POST', '/generator/create', payload, {
      token_present: Boolean(getAccessToken()),
    })
    return api
      .post<GeneratorCreateResponse>('/generator/create', payload)
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('GENERATOR', 'POST', '/generator/create', err, payload)
        throw err
      })
  },
}

/**
 * Быстрая генерация инцидентов (chaos/lab, validate: false).
 * Тот же сервис `/api/generator/*`, JWT обязателен.
 */
export type IncidentPrimitive = GeneratorPrimitive & {
  sandbox_type?: 'standard' | 'docker' | 'k8s' | string
}

export type IncidentsGenerateType = 'chaos' | 'lab'

export type IncidentsGenerateRequest =
  | { primitive: string; type: IncidentsGenerateType; validate: false }
  | { primitives: string[]; type: IncidentsGenerateType; validate: false }
  | { type: IncidentsGenerateType; validate: false }


export type IncidentsGenerateResponse = {
  message: string
  description: string
  sandbox_type?: 'standard' | 'docker' | 'k8s' | string
  scripts?: Record<string, string>
}

export const incidentsApi = {
  getPrimitives: () => fetchGeneratorPrimitives<IncidentPrimitive>(),
  generate: (body: IncidentsGenerateRequest) => {
    const payload = { ...body, include_scripts: true }
    apiLog('INCIDENTS', 'POST', '/generator/create', payload, {
      token_present: Boolean(getAccessToken()),
    })
    return api
      .post<IncidentsGenerateResponse>('/generator/create', payload)
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('INCIDENTS', 'POST', '/generator/create', err, payload)
        throw err
      })
  },
}
// ─────────────────────────────────────────────────────────────────────────────
// Investigations (готовые квесты)
// ─────────────────────────────────────────────────────────────────────────────

export type InvestigationQuest = {
  id: string
  title: string
  story?: string | null
  description?: string | null
  difficulty?: 'junior' | 'middle' | 'senior' | string | null
  themes?: string[] | null
}

export type InvestigationStartResponse = {
  session_id: string
  ws_url: string
  expires_at?: string
  message?: string
}

export type InvestigationCompleteResponse = {
  message?: string
  success?: boolean
  points?: number
  total_xp?: number
  output?: string
  score?: number
  xp_earned?: number
  passed?: boolean
  details?: unknown
}

export const investigationsApi = {
  list: () => {
    apiLog('INVESTIGATIONS', 'GET', '/investigations')
    return api
      .get<InvestigationQuest[]>('/investigations')
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch((err) => {
        apiLogError('INVESTIGATIONS', 'GET', '/investigations', err)
        throw err
      })
  },
  get: (questId: string) => {
    const path = `/investigations/${encodeURIComponent(questId)}`
    apiLog('INVESTIGATIONS', 'GET', path)
    return api
      .get<InvestigationQuest>(path)
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('INVESTIGATIONS', 'GET', path, err)
        throw err
      })
  },
  start: (questId: string) => {
    const path = `/investigations/${encodeURIComponent(questId)}/start`
    apiLog('INVESTIGATIONS', 'POST', path)
    return api
      .post<InvestigationStartResponse>(path, {})
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('INVESTIGATIONS', 'POST', path, err)
        throw err
      })
  },
  complete: (questId: string, body?: { time_spent_seconds?: number }) => {
    const path = `/investigations/${encodeURIComponent(questId)}/complete`
    apiLog('INVESTIGATIONS', 'POST', path, body || {})
    return api
      .post<InvestigationCompleteResponse>(path, body || {})
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('INVESTIGATIONS', 'POST', path, err, body || {})
        throw err
      })
  },
  leaderboard: () => {
    const path = '/investigations/leaderboard'
    apiLog('INVESTIGATIONS', 'GET', path)
    return api
      .get<{ week_start?: string; leaders?: Array<{ username: string; points: number; completed: number }> }>(path)
      .then((r) => (Array.isArray(r.data?.leaders) ? r.data.leaders : []))
      .catch((err) => {
        apiLogError('INVESTIGATIONS', 'GET', path, err)
        return [] as Array<{ username: string; points: number; completed: number }>
      })
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Multiplayer — командные комнаты
// ─────────────────────────────────────────────────────────────────────────────

export type MultiplayerRoom = {
  room_id: string
  created_by: string
  scenario_type: string | null
  scenario_name: string | null
  max_players: number
  current_players: number
  leader_id: string | null
  status: string
  sandbox_session_id: string
  expires_at: string
  ws_url?: string
  message?: string
}

export type MultiplayerParticipantInfo = {
  user_id: string
  username: string
  is_leader: boolean
}

export type MultiplayerChatMessage = {
  user: string
  message: string
  timestamp: string
}

export const multiplayerApi = {
  listRooms: () =>
    api
      .get<MultiplayerRoom[]>('/multiplayer/rooms')
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch(() => [] as MultiplayerRoom[]),

  create: (body: { type?: 'chaos' | 'lab'; scenario?: string; weak_themes?: boolean; max_players?: number }) => {
    apiLog('MULTIPLAYER', 'POST', '/multiplayer/create', body)
    return api
      .post<MultiplayerRoom>('/multiplayer/create', body)
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('MULTIPLAYER', 'POST', '/multiplayer/create', err, body)
        throw err
      })
  },

  join: (roomId: string) => {
    const path = `/multiplayer/join/${encodeURIComponent(roomId)}`
    apiLog('MULTIPLAYER', 'POST', path)
    return api
      .post<{ room: MultiplayerRoom; ws_url: string; message: string }>(path, {})
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('MULTIPLAYER', 'POST', path, err)
        throw err
      })
  },

  getChat: (roomId: string) => {
    const path = `/multiplayer/room/${encodeURIComponent(roomId)}/chat`
    apiLog('MULTIPLAYER', 'GET', path)
    return api
      .get<MultiplayerChatMessage[]>(path)
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch(() => [] as MultiplayerChatMessage[])
  },

  sendChat: (roomId: string, message: string) => {
    const path = `/multiplayer/room/${encodeURIComponent(roomId)}/chat`
    apiLog('MULTIPLAYER', 'POST', path, { message })
    return api
      .post<{ status: string }>(path, { message })
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('MULTIPLAYER', 'POST', path, err, { message })
        throw err
      })
  },

  transferLeader: (roomId: string, userId: string) => {
    const path = `/multiplayer/room/${encodeURIComponent(roomId)}/leader`
    apiLog('MULTIPLAYER', 'POST', path, { user_id: userId })
    return api
      .post<{ message: string; new_leader: string }>(path, { user_id: userId })
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('MULTIPLAYER', 'POST', path, err, { user_id: userId })
        throw err
      })
  },

  getParticipants: (roomId: string) => {
    const path = `/multiplayer/room/${encodeURIComponent(roomId)}/participants`
    return api
      .get<MultiplayerParticipantInfo[]>(path)
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch(() => [] as MultiplayerParticipantInfo[])
  },

  getTask: (roomId: string) => {
    const path = `/multiplayer/room/${encodeURIComponent(roomId)}/task`
    return api
      .get<{ description: string }>(path)
      .then((r) => r.data)
      .catch(() => ({ description: '' }))
  },

  closeRoom: (roomId: string) => {
    const path = `/multiplayer/room/${encodeURIComponent(roomId)}`
    return api
      .delete<{ message: string }>(path)
      .then((r) => r.data)
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// Guilds — гильдии
// ─────────────────────────────────────────────────────────────────────────────

export type GuildChatMessage = {
  user: string
  message: string
  timestamp: string
}

export type GuildMember = {
  user_id: string
  username: string
  level: string | number
  xp: number
  role: string
}

export type GuildLeaderboardEntry = {
  username: string
  level: string | number
  xp: number
}

export type GuildQuest = {
  id: string
  title: string
  description: string | null
  target_url?: string | null
  xp_reward: number
  is_completed: boolean
}

export const guildsApi = {
  create: (name: string, description = '') => {
    apiLog('GUILDS', 'POST', '/guilds', { name, description })
    return api
      .post<{ guild_id: string }>('/guilds', { name, description })
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('GUILDS', 'POST', '/guilds', err, { name, description })
        throw err
      })
  },

  join: (guildId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/join`
    apiLog('GUILDS', 'POST', path)
    return api
      .post<{ message: string }>(path, {})
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('GUILDS', 'POST', path, err)
        throw err
      })
  },

  getChat: (guildId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/chat`
    apiLog('GUILDS', 'GET', path)
    return api
      .get<GuildChatMessage[]>(path)
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch(() => [] as GuildChatMessage[])
  },

  sendChat: (guildId: string, message: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/chat`
    apiLog('GUILDS', 'POST', path, { message })
    return api
      .post<{ status: string }>(path, { message })
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('GUILDS', 'POST', path, err, { message })
        throw err
      })
  },

  getMembers: (guildId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/members`
    apiLog('GUILDS', 'GET', path)
    return api
      .get<GuildMember[]>(path)
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch((err) => {
        apiLogError('GUILDS', 'GET', path, err)
        throw err
      })
  },

  getLeaderboard: (guildId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/leaderboard`
    apiLog('GUILDS', 'GET', path)
    return api
      .get<GuildLeaderboardEntry[]>(path)
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch((err) => {
        apiLogError('GUILDS', 'GET', path, err)
        throw err
      })
  },

  kick: (guildId: string, userId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/kick/${encodeURIComponent(userId)}`
    apiLog('GUILDS', 'DELETE', path)
    return api
      .delete<{ message: string }>(path)
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('GUILDS', 'DELETE', path, err)
        throw err
      })
  },

  getQuests: (guildId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/quests`
    apiLog('GUILDS', 'GET', path)
    return api
      .get<GuildQuest[]>(path)
      .then((r) => (Array.isArray(r.data) ? r.data : []))
      .catch((err) => {
        apiLogError('GUILDS', 'GET', path, err)
        throw err
      })
  },

  createQuest: (
    guildId: string,
    body: { title: string; description?: string; xp_reward?: number; target_url?: string },
  ) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/quests`
    apiLog('GUILDS', 'POST', path, body)
    return api
      .post<{ message: string; id: string }>(path, body)
      .then((r) => r.data)
      .catch((err) => {
        apiLogError('GUILDS', 'POST', path, err, body)
        throw err
      })
  },

  completeQuest: (guildId: string, questId: string) => {
    const path = `/guilds/${encodeURIComponent(guildId)}/quests/${encodeURIComponent(questId)}/complete`
    apiLog('GUILDS', 'POST', path)
    return api.post<{ message: string; xp_earned: number }>(path, {}).then((r) => r.data)
  },
}
export default api
