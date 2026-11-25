// frontend/e2e/terminal.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Sandbox Terminal UI', () => {
  test('should mock login, open terminal, and send input to WebSocket', async ({ page }) => {
    // Массив для перехвата сообщений, отправленных в WebSocket
    const wsMessages: string[] = [];

    // === 1. МОКАЕМ WebSocket (до создания песочницы!) ===
    await page.routeWebSocket('ws://localhost:5003/**', (ws) => {
      ws.onMessage((message) => {
        wsMessages.push(message.toString());
      });
    });

    // === 2. МОКАЕМ HTTP API ===
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'fake-jwt-token',
          refresh_token: 'fake-refresh-token',
          user: { id: '1', email: 'test@test.ru', username: 'testuser' }
        }),
      });
    });

    await page.route('**/api/sandbox/create', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          session_id: 'fake-session-123',
          ws_url: 'ws://localhost:5003/terminal/fake-session-123',
          expires_at: new Date(Date.now() + 3600000).toISOString(),
          status: 'success'
        }),
      });
    });

    await page.route('**/api/sandbox/*/ws-token', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ws_token: 'fake-ws-token' }),
      });
    });

    // === 3. ЛОГИН ===
    await page.goto('/login');
    await page.locator('input[name="email"]').fill('test@test.ru');
    await page.locator('input[name="password"]').fill('Password123');
    await page.locator('button[type="submit"]').first().click();
    await page.waitForURL(/.*learning/, { timeout: 10000 });

    // === 4. ТЕРМИНАЛ ===
    await page.goto('/terminal');
    const createBtn = page.getByRole('button', { name: /Launch|Запустить/i }).first();
    await expect(createBtn).toBeEnabled({ timeout: 10000 });
    await createBtn.click();

    const terminal = page.locator('.xterm');
    await expect(terminal).toBeVisible({ timeout: 15000 });

    // Ждем, пока WebSocket-мок подключится (в терминале появится приглашение)
    await page.waitForTimeout(2000);

    // === 5. ВВОД В ТЕРМИНАЛ ===
    await page.locator('.xterm-helper-textarea').focus();
    await page.keyboard.type('echo test');
    await page.keyboard.press('Enter');

    // === 6. ПРОВЕРКА: данные ушли в WebSocket ===
    // Ждем, пока WebSocket получит наше сообщение
    await expect.poll(() => wsMessages.join(''), { timeout: 5000 }).toContain('echo test');
  });
});
