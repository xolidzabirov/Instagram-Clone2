# План мобильного приложения (`apps/mobile`, Expo + FSD)

Мобильное приложение в монорепо (`apps/mobile`) строится поверх стабилизированного API (`apps/api`) и общего контракта `@ig/shared`.

## 1. Стек и интеграция с API

- **Фреймворк:** Expo SDK 53 / React Native 0.79, TypeScript, Expo Router (файловая маршрутизация).
- **Архитектура:** Feature-Sliced Design (`src/shared`, `src/entities`, `src/features`, `src/widgets`, `src/app`), общий контракт `@ig/shared`.
- **Авторизация:** заголовок `X-Client: mobile` на auth-эндпоинтах; `accessToken` хранится в памяти (Zustand), `refreshToken` — в `expo-secure-store`. При 401 клиент автоматически делает единый `POST /auth/refresh` (очередь параллельных запросов) и сохраняет новый `refreshToken`.
- **Данные и realtime:** `@tanstack/react-query`, `axios`, `socket.io-client` (`/ws`).
- **Медиа и списки:** `expo-image`, `@shopify/flash-list`, `expo-video`, `expo-image-picker`, `expo-notifications`, `react-native-reanimated`, `react-native-gesture-handler`.

## 2. Навигация и экраны

- **Auth stack (`app/(auth)/`):**
  - `login.tsx` — вход (username / email + пароль)
  - `register.tsx` — регистрация + подтверждение кода
- **Main Tabs (`app/(tabs)/`):**
  - `index.tsx` — Главная (Stories tray + лента постов, лайки, сохранения, репосты, комментарии)
  - `reels.tsx` — Reels (вертикальный snap-плеер `expo-video`, двойной тап, комментарии)
  - `direct.tsx` — Direct (Notes сверху, список чатов и переписка)
  - `explore.tsx` — Explore и поиск (люди, хэштеги, места)
  - `profile.tsx` — Профиль (шапка, Highlights, сетка 3:4, переход в настройки и создание поста)
- **Дополнительные экраны:**
  - `create.tsx` — выбор фото/видео из камеры и галереи (`expo-image-picker`), загрузка в `/media/upload` и публикация поста/сторис
  - `story/[userId].tsx` — просмотрщик Stories с прогресс-барами и реакциями
  - `direct/[id].tsx` — экран чата Direct в реальном времени (`Socket.IO`)
  - `post/[id].tsx` — детальный экран поста и комментарии
  - `user/[username].tsx` — чужой профиль с подписками/блокировкой
  - `settings.tsx` — настройки приватности, «Ваш алгоритм», push-уведомления

## 3. Этапы реализации (MOB-1 … MOB-11)

1. **MOB-1:** Каркас `apps/mobile` (`package.json`, `app.json`, `eas.json`, `metro.config.js` для монорепо, `tsconfig.json`, FSD-слои, подключение `@ig/shared`).
2. **MOB-2:** Клиент API + `SecureStore` для refresh-токена, `useSessionStore`, автообновление токена, экраны входа и регистрации.
3. **MOB-3:** Нижние табы (`Главная · Reels · Direct · Поиск · Профиль`).
4. **MOB-4:** Главная лента, карточки постов, лайки, сохранения, модалка/экран комментариев.
5. **MOB-5:** Камера/галерея и публикация постов/сторис.
6. **MOB-6:** Просмотрщик сторис с прогрессом, удержанием и реакциями.
7. **MOB-7:** Вертикальная лента Reels (`expo-video`).
8. **MOB-8:** Профили, поиск и Explore-сетка.
9. **MOB-9:** Direct-список, Notes и чат в реальном времени.
10. **MOB-10:** Push-уведомления (`expo-notifications`, регистрация токена через `POST /push/subscriptions`).
11. **MOB-11:** Конфигурация сборки EAS (`eas.json` для `development`, `preview`, `production` Android/iOS).
