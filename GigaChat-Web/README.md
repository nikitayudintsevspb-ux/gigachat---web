# GigaChat Web для iPad 4 / iOS 10

Лёгкий тёмный клиент без сторонних библиотек и сборщика. Клиент использует XMLHttpRequest для совместимости со старым Safari.

## GitHub Pages
1. Создай репозиторий и загрузи в корень `index.html`, `style.css`, `app.js`.
2. В Settings → Pages включи публикацию из ветки `main`, папка `/root`.
3. Скопируй адрес сайта.

## Cloudflare Worker — API-посредник
GitHub Pages не запускает серверный код. Для безопасного доступа к GigaChat нужен Worker.

1. Создай Cloudflare Worker из `worker/worker.js`.
2. Добавь секрет `GIGACHAT_KEY` в настройках Worker или командой `npx wrangler secret put GIGACHAT_KEY`.
3. Введи ключ в секретный запрос Wrangler. Не помещай его в HTML, JS или GitHub.
4. Установи `ALLOWED_ORIGIN` в точный origin GitHub Pages, например `https://USERNAME.github.io`.
5. Опубликуй Worker и скопируй его URL.
6. В `app.js` замени `API_URL` на URL Worker без завершающего слеша.

## Возможности
- История чатов в LocalStorage устройства.
- Создание и переключение диалогов.
- Очистка истории.
- Отправка последних 20 сообщений в контекст.
- Тёмная адаптивная тема.
- Клиентская часть использует старые совместимые API браузера.

## Важно
Ключ не включён в архив: репозиторий GitHub Pages публичен, поэтому секрет должен храниться только в Cloudflare Worker. История хранится только локально на конкретном iPad. Перед реальным использованием проверь API-ключ и настройки доступа GigaChat.
