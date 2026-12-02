import type React from 'react'
import { Link } from 'react-router-dom'

export default function Privacy(): React.ReactElement {
  return (
    <div className="landing-page min-h-screen" style={{ backgroundColor: 'var(--page-bg)' }}>
      <div className="absolute inset-0 app-bg" aria-hidden />
      <div className="relative z-10 p-6 sm:p-10 max-w-3xl mx-auto">
        <Link to="/" className="forge-link mb-8 inline-flex text-[var(--text-secondary)] hover:text-[var(--icon-accent)]">
          ← PenguinForge
        </Link>
        <p className="forge-eyebrow">Legal</p>
        <h1 className="page-title mt-2 mb-3">Политика конфиденциальности</h1>
        <p className="text-[var(--text-secondary)] mb-8">Редакция от 2 декабря 2026 г.</p>

        <div className="forge-panel p-6 sm:p-8 space-y-6 text-[var(--text-secondary)] leading-relaxed">
          <p className="text-[var(--text-primary)]">
            Настоящая Политика описывает, как PenguinForge обрабатывает персональные данные пользователей.
          </p>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">1. Оператор</h2>
            <p>Оператор персональных данных: Кауров Александр Юрьевич, ИНН 301609188888, адрес: 414056, г. Астрахань, ул. Татищева, д. 24.</p>
            <p>Контакт по вопросам персональных данных: penguinforge@mail.ru.</p>
          </div>

            <div>
              <h2 className="font-semibold text-[var(--text-primary)] mb-2">2. Возраст пользователей</h2>
              <p>Сервис не предназначен для лиц младше 14 лет. Регистрируясь, пользователь подтверждает, что достиг 14 лет. Если вам меньше 14 лет, пожалуйста, не регистрируйтесь.</p>
            </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">3. Какие данные мы обрабатываем</h2>
            <p>— адрес электронной почты;</p>
            <p>— имя пользователя (логин);</p>
            <p>— хеш пароля (сам пароль в открытом виде не хранится);</p>
            <p>— прогресс обучения, статистика, достижения;</p>
            <p>— технические данные: идентификатор сессии, служебные журналы.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">4. Цели обработки</h2>
            <p>— регистрация и аутентификация пользователя;</p>
            <p>— сохранение прогресса и выдача заданий;</p>
            <p>— работа сервисов подсказок;</p>
            <p>— обеспечение работоспособности и безопасности Сервиса.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">5. Правовые основания</h2>
            <p>Согласие пользователя, выраженное при регистрации, и исполнение <Link to="/terms" className="text-[var(--icon-accent)] underline">Пользовательского соглашения</Link>.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">6. Обработчики и передача данных</h2>
            <p>Данные размещаются на серверах в Российской Федерации (Yandex Cloud).</p>
            <p>Для формирования подсказок текст задания и запроса пользователя может передаваться в сервис GigaChat (ПАО Сбербанк) в объёме, необходимом для ответа.</p>
            <p>Трансграничная передача персональных данных не осуществляется.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">7. Хранение в браузере</h2>
            <p>Сервис использует localStorage для хранения токена сессии и настроек интерфейса. Эти данные не передаются третьим лицам и удаляются при выходе из аккаунта.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">8. Сроки хранения и удаление</h2>
            <p>Данные хранятся, пока существует учётная запись. Аккаунт и связанные данные удаляются по запросу пользователя на penguinforge@mail.ru.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">9. Права пользователя</h2>
            <p>Вы вправе запросить сведения об обработке своих данных, потребовать их уточнения, блокирования или удаления, а также отозвать согласие. Вы также вправе обратиться с жалобой в Роскомнадзор. Напишите на penguinforge@mail.ru — ответ в течение 10 рабочих дней.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">10. Меры защиты</h2>
            <p>HTTPS, хеширование паролей, ограничение доступа к инфраструктуре, резервное копирование.</p>
          </div>

          <div>
            <h2 className="font-semibold text-[var(--text-primary)] mb-2">11. Изменения</h2>
            <p>Актуальная редакция всегда доступна на этой странице. Дата редакции указана выше.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
