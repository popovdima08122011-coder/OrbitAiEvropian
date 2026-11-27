/* Настройки ORBIS.
   Без Firebase сайт работает сразу, но онлайн и память Орби видны только тебе на этом устройстве.
   Чтобы все посетители видели друг друга и общая память работала для всех — вставь сюда конфиг Firebase (см. README.md). */
window.ORBIS_CONFIG = {
  firebase: null,
  /* пример:
  firebase: {
    apiKey: "AIza...",
    authDomain: "orbis-12345.firebaseapp.com",
    projectId: "orbis-12345",
    storageBucket: "orbis-12345.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abcdef"
  },
  */
  /* ID владельца — открой свой сайт с ?id в конце адреса, скопируй ID и вставь сюда */
  owners: []
};
