# 🚨 Инцидент: сервис myapp.service не стартует с ошибкой 'Permission denied'. Три файла в /opt/myapp/ имеют неверные права или владельца. Разберись через ls -la и stat, исправь так, чтобы сервис смог запуститься, и напиши отчёт в /home/sandbox/report.txt.
**Сложность:** Junior  
**Категория:** flagship, permissions, investigation, troubleshooting  
**Тип:** Lab

---

## 🎯 Задача
🚨 Инцидент: сервис myapp.service не стартует с ошибкой 'Permission denied'. Три файла в /opt/myapp/ имеют неверные права или владельца. Разберись через ls -la и stat, исправь так, чтобы сервис смог запуститься, и напиши отчёт в /home/sandbox/report.txt.


## 🛠️ Что нужно сделать
Выполните следующие шаги для настройки системы. После завершения запустите проверку через скрипт `check.sh`.



## ✅ Ожидаемый результат
Проверочный скрипт `check.sh` выполняется без ошибок.


## 📘 Полезные ресурсы
- [Документация по команде `file_permissions_investigation`](https://man7.org/linux/man-pages/man1/file_permissions_investigation.1.html)