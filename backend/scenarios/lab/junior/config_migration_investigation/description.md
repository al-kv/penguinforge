# 🚨 Инцидент: старая плоская структура конфигов в /opt/legacy/conf/ мешает деплою. Требуется реорганизация: разложить файлы по подкаталогам (app/, db/, cache/, secrets/), переименовать старый формат .ini в новый .conf, а секрет (пароль БД) вынести в отдельный файл /opt/new/conf/secrets/.env с chmod 600. Итоговая структура должна быть идентична /home/sandbox/EXPECTED_STRUCTURE.txt. Отчёт в /home/sandbox/report.txt.
**Сложность:** Junior  
**Категория:** flagship, config, migration, investigation  
**Тип:** Lab

---

## 🎯 Задача
🚨 Инцидент: старая плоская структура конфигов в /opt/legacy/conf/ мешает деплою. Требуется реорганизация: разложить файлы по подкаталогам (app/, db/, cache/, secrets/), переименовать старый формат .ini в новый .conf, а секрет (пароль БД) вынести в отдельный файл /opt/new/conf/secrets/.env с chmod 600. Итоговая структура должна быть идентична /home/sandbox/EXPECTED_STRUCTURE.txt. Отчёт в /home/sandbox/report.txt.


## 🛠️ Что нужно сделать
Выполните следующие шаги для настройки системы. После завершения нажмите кнопку «Проверить» в интерфейсе.



## ✅ Ожидаемый результат
Проверка в интерфейсе завершится успешно.


## 📘 Полезные ресурсы
- [Документация по команде `config_migration_investigation`](https://man7.org/linux/man-pages/man1/config_migration_investigation.1.html)