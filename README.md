# ORBIS — живой глобус

3D-глобус из точек, на котором видно всех, кто сейчас на сайте, плюс бот **Орби** со своим мозгом: отвечает на вопросы, делает тесты и тексты, пишет код и собирает дизайн.

## Что в архиве

| Файл | Зачем |
|---|---|
| `index.html` | весь сайт: глобус, страницы, бот |
| `platform.js` | переходник: онлайн, память и поиск для бота |
| `firebase-config.js` | твои настройки (Firebase и ID владельца) |
| `firestore.rules` | правила доступа к базе Firebase |
| `.nojekyll` | чтобы GitHub Pages ничего не переделывал |

## 1. Запуск на GitHub Pages (5 минут)

1. Зайди на github.com → **New repository** → имя, например `orbis` → **Public** → **Create repository**.
2. Нажми **uploading an existing file** (или **Add file → Upload files**) и перетащи все файлы из архива. Нажми **Commit changes**.
3. Открой **Settings → Pages**. В **Source** выбери **Deploy from a branch**, ветка **main**, папка **/ (root)** → **Save**.
4. Через 1–2 минуты сайт будет по адресу `https://ТВОЙ-НИК.github.io/orbis/`.

Сразу работает: глобус, все страницы, выбор города, бот (факты ищет в Википедии, код — на Stack Overflow), код и дизайн.
Пока Firebase не подключён, онлайн и память Орби хранятся **только в твоём браузере**: другие посетители друг друга не видят.

## 2. Общий онлайн и память для всех (Firebase, бесплатно)

1. Открой https://console.firebase.google.com → **Create a project** (Google Analytics можно выключить).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
3. **Build → Firestore Database → Create database** → регион, например `eur3` → **Start in production mode**.
4. Шестерёнка → **Project settings** → внизу **Your apps** → значок **</>** (Web) → любое имя → **Register app**.
   Скопируй объект `firebaseConfig` и вставь его в `firebase-config.js` вместо `firebase: null`:
   ```js
   firebase: {
     apiKey: "AIza...",
     authDomain: "orbis-12345.firebaseapp.com",
     projectId: "orbis-12345",
     storageBucket: "orbis-12345.appspot.com",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcdef"
   },
   ```
5. **Authentication → Settings → Authorized domains → Add domain** → `ТВОЙ-НИК.github.io`.
6. Залей обновлённый `firebase-config.js` в репозиторий (открой файл на GitHub → карандаш → вставь → **Commit**).

Ключ `apiKey` у Firebase для сайтов публичный — его можно хранить на GitHub, данные защищают правила из шага 3.

## 3. Админ-панель только для тебя

1. Открой свой сайт с `?id` в конце: `https://ТВОЙ-НИК.github.io/orbis/?id` — внизу появится **Твой ID**.
2. Впиши этот ID:
   - в `firebase-config.js` → `owners: ["твой-ID"]`;
   - в `firestore.rules` вместо `ВСТАВЬ_СВОЙ_ID`.
3. В Firebase: **Firestore Database → Rules** → удали всё → вставь содержимое `firestore.rules` → **Publish**.
4. Залей обновлённый `firebase-config.js` на GitHub.

Теперь только ты видишь вкладку **Админ**: меняешь название сайта и объявление, видишь всех посетителей и чистишь память Орби.
ID привязан к браузеру: если очистить данные сайта или зайти с другого устройства, будет новый ID — добавь и его в оба места.

## Ограничения бесплатных сервисов

- Firebase (тариф Spark): около 50 000 чтений и 20 000 записей в день — для небольшого сайта хватает с запасом.
- Stack Overflow без ключа: около 300 поисков кода в день с одного IP.
- Википедия: без жёстких лимитов для обычного использования.

## Как обновлять

Чтобы что-то поменять, замени нужный файл в репозитории — GitHub Pages обновит сайт сам за минуту-две.
