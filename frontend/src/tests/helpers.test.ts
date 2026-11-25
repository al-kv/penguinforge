import { describe, it, expect } from 'vitest'

// Тестируем логику формирования WebSocket URL (из Терминала, Лаб и Daily)
function buildWsUrl(wsUrl: string, accessToken: string): string {
  try {
    const url = new URL(wsUrl)
    url.searchParams.set('token', accessToken)
    return url.toString()
  } catch {
    const sep = wsUrl.includes('?') ? '&' : '?'
    return `${wsUrl}${sep}token=${encodeURIComponent(accessToken)}`
  }
}

// Тестируем маппинг опыта по уровням
function getUserLevel(xp: number): 'junior' | 'middle' | 'senior' {
  if (xp < 1500) return 'junior'
  if (xp < 5000) return 'middle'
  return 'senior'
}

describe('Вспомогательные утилиты (Helpers)', () => {
  describe('buildWsUrl', () => {
    it('должен правильно добавлять токен к стандартному wss URL', () => {
      const base = 'wss://panel.mylink-tech-website.ru/terminal/abc-123'
      const token = 'my_jwt_token_xyz'
      const result = buildWsUrl(base, token)
      expect(result).toBe('wss://panel.mylink-tech-website.ru/terminal/abc-123?token=my_jwt_token_xyz')
    })

    it('должен корректно обрабатывать URL, если в нём уже есть другие query-параметры', () => {
      const base = 'wss://panel.mylink-tech-website.ru/terminal/abc-123?env=prod'
      const token = 'my_jwt_token_xyz'
      const result = buildWsUrl(base, token)
      expect(result).toBe('wss://panel.mylink-tech-website.ru/terminal/abc-123?env=prod&token=my_jwt_token_xyz')
    })

    it('должен работать корректно с невалидными URL строками (fallback)', () => {
      const base = '/relative-websocket-path'
      const token = 'my_jwt_token_xyz'
      const result = buildWsUrl(base, token)
      expect(result).toBe('/relative-websocket-path?token=my_jwt_token_xyz')
    })
  })

  describe('getUserLevel', () => {
    it('должен возвращать junior при XP < 1500', () => {
      expect(getUserLevel(0)).toBe('junior')
      expect(getUserLevel(1499)).toBe('junior')
    })

    it('должен возвращать middle при XP от 1500 до 4999', () => {
      expect(getUserLevel(1500)).toBe('middle')
      expect(getUserLevel(3000)).toBe('middle')
      expect(getUserLevel(4999)).toBe('middle')
    })

    it('должен возвращать senior при XP >= 5000', () => {
      expect(getUserLevel(5000)).toBe('senior')
      expect(getUserLevel(12000)).toBe('senior')
    })
  })
})
