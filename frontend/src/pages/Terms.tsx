import type React from 'react'
import { Link } from 'react-router-dom'

export default function Terms(): React.ReactElement {
  return (
    <div className="landing-page min-h-screen" style={{ backgroundColor: 'var(--page-bg)' }}>
      <div className="absolute inset-0 app-bg" aria-hidden />
      <div className="relative z-10 p-6 sm:p-10 max-w-3xl mx-auto">
        <Link to="/" className="forge-link mb-8 inline-flex text-[var(--text-secondary)] hover:text-[var(--icon-accent)]">
          ← PenguinForge
        </Link>
        <p className="forge-eyebrow">Legal</p>
        <h1 className="page-title mt-2 mb-3">Пользовательское соглашение</h1>
        <p className="text-[var(--text-secondary)] mb-8">Редакция от 2 декабря 2026 г.</p>

        <div className="forge-panel p-6 sm:p-8 space-y-6 text-[var(--text-secondary)] leading-relaxed">
          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">1. Общие положения</h2>
            <p>1.1. PenguinForge (penguinforge.ru) — учебный тренажёр по Linux и DevOps.</p>
            <p>1.2. Используя Сервис, вы соглашаетесь с настоящим Соглашением и <Link to="/privacy" className="text-[var(--icon-accent)] underline">Политикой конфиденциальности</Link>.</p>
            <p>1.3. Оператор Сервиса: Кауров Александр Юрьевич (далее — Администрация).</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">2. Регистрация</h2>
            <p>2.1. Для доступа к лабораториям требуется учётная запись.</p>
            <p>2.2. Пользователь обязуется указывать достоверные данные и не передавать доступ третьим лицам.</p>
            <p>2.3. Сервис не предназначен для лиц младше 14 лет.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">3. Использование Сервиса</h2>
            <p>3.1. Сервис используется только в учебных целях.</p>
            <p>3.2. Запрещается атаковать инфраструктуру Сервиса и третьих лиц, обходить ограничения песочниц, рассылать вредоносный код, нарушать законодательство РФ.</p>
            <p>3.3. Песочницы предоставляются «как есть» и могут быть перезапущены или удалены без сохранения данных.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">4. Интеллектуальная собственность</h2>
            <p>4.1. Код Сервиса распространяется под лицензией AGPL-3.0.</p>
            <p>4.2. Учебные материалы предназначены для личного использования.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">5. Ответственность</h2>
            <p>5.1. Сервис предоставляется «как есть», без гарантий бесперебойной работы.</p>
            <p>5.2. Администрация не несёт ответственности за утрату данных в песочницах и за последствия применения полученных навыков.</p>
            <p>5.3. Администрация вправе приостановить доступ при нарушении Соглашения.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">6. Персональные данные</h2>
            <p>6.1. Обработка персональных данных регулируется <Link to="/privacy" className="text-[var(--icon-accent)] underline">Политикой конфиденциальности</Link>.</p>
            <p>6.2. Пользователь вправе удалить учётную запись, направив запрос на penguinforge@mail.ru.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">7. Изменения</h2>
            <p>7.1. Актуальная редакция публикуется на этой странице.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
