# Сетевой интерфейс eth0 исключён из автозапуска — в /etc/network/interfaces нет блока auto eth0. Восстанови настройку: auto eth0 + iface eth0 inet dhcp
**Сложность:** Junior  
**Категория:** network, interface, configuration  
**Тип:** Chaos

---

## 🎯 Задача
Сетевой интерфейс eth0 исключён из автозапуска — в /etc/network/interfaces нет блока auto eth0. Восстанови настройку: auto eth0 + iface eth0 inet dhcp


## 🔍 Симптомы
Исходное состояние системы нарушено. Требуется диагностировать и исправить проблему.



## ✅ Ожидаемый результат
После восстановления проверочный скрипт `check.sh` выполняется успешно.


## 📘 Полезные ресурсы
- [Документация по команде `interface-down`](https://man7.org/linux/man-pages/man1/interface-down.1.html)