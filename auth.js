(function () {
"use strict";

var SUPABASE_URL = "https://kbgqehhgltqzfgjwaqeh.supabase.co";
var SUPABASE_KEY = "sb_publishable_JndOxaPEndQ-SrHFnQfMCw_44EprVDu";
var CHAT_KEY = "gigachat_web_chats_v1";
var client = window.supabase && window.supabase.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

var overlay = document.getElementById("authOverlay");
var openButton = document.getElementById("authOpenButton");
var closeButton = document.getElementById("authCloseButton");
var form = document.getElementById("authForm");
var emailInput = document.getElementById("authEmail");
var passwordInput = document.getElementById("authPassword");
var passwordLabel = document.getElementById("authPasswordLabel");
var submitButton = document.getElementById("authSubmit");
var title = document.getElementById("authTitle");
var description = document.getElementById("authDescription");
var status = document.getElementById("authStatus");
var registerButton = document.getElementById("authRegister");
var forgotButton = document.getElementById("authForgot");
var mode = "login";
var currentUser = null;
var syncTimer = null;
var isApplyingRemote = false;

var style = document.createElement("style");
style.textContent = `
.top-actions{display:flex;align-items:center;gap:7px}
.auth-open-button{height:40px;padding:7px 10px;border:1px solid var(--accent);border-radius:11px;background:#ffffff0b;color:#e5edf8;font-size:13px;white-space:nowrap}
.auth-open-button:hover{background:var(--accent-soft)}
.auth-overlay{position:fixed;z-index:30;inset:0;display:grid;place-items:center;padding:18px;background:#070b12c9;backdrop-filter:blur(12px)}
.auth-overlay[hidden]{display:none}
.auth-card{position:relative;width:min(100%,390px);padding:26px 22px 20px;border:1px solid #8fb8f555;border-radius:20px;background:linear-gradient(145deg,#243145,#171d2b);box-shadow:0 24px 80px #0009;color:#edf2fa}
.auth-card h2{margin:0 30px 8px 0;font-size:22px}
.auth-card p{color:#aebbd0;font-size:13px;line-height:1.45}
.auth-card label{display:flex;flex-direction:column;gap:7px;margin:15px 0;color:#dce5f2;font-size:13px}
.auth-card input{width:100%;height:44px;padding:9px 11px;border:1px solid #526783;border-radius:10px;background:#121b29;color:#fff;font-size:16px}
.auth-card form>button{width:100%;height:44px;margin-top:8px;border:1px solid var(--accent);border-radius:11px;background:var(--accent);color:#142033;font-weight:700}
.auth-card button:disabled{opacity:.55}
.auth-close{position:absolute;right:13px;top:10px;border:0;background:transparent;color:#dce5f2;font-size:28px}
.auth-links{display:flex;justify-content:space-between;gap:10px;margin-top:14px}
.auth-links button{border:0;background:transparent;color:#a9c8f5;font-size:12px}
#authStatus{min-height:18px;margin:12px 0 0;color:#c9d8ec;overflow-wrap:anywhere}
@media(max-width:640px){.top-actions{gap:4px}.auth-open-button{height:38px;padding:6px 8px;font-size:12px}.topbar #newChatButton{font-size:11px}}
`;
document.head.appendChild(style);

function say(message, isError) {
  status.textContent = message || "";
  status.style.color = isError ? "#ffb6b6" : "#c9d8ec";
}
function show() { overlay.hidden = false; say(""); }
function hide() { overlay.hidden = true; }
function setMode(next) {
  mode = next;
  passwordLabel.hidden = next === "forgot";
  passwordInput.required = next !== "forgot";
  passwordInput.autocomplete = next === "register" ? "new-password" : "current-password";
  if (next === "login") {
    title.textContent = "Вход";
    description.textContent = "Войди, чтобы открыть свою историю чатов.";
    submitButton.textContent = "Войти";
  } else if (next === "register") {
    title.textContent = "Регистрация";
    description.textContent = "После регистрации проверь почту и подтверди адрес.";
    submitButton.textContent = "Создать аккаунт";
  } else if (next === "forgot") {
    title.textContent = "Восстановление пароля";
    description.textContent = "Отправим письмо со ссылкой для смены пароля.";
    submitButton.textContent = "Отправить ссылку";
  } else {
    title.textContent = "Новый пароль";
    description.textContent = "Придумай новый пароль длиной не менее 8 символов.";
    submitButton.textContent = "Сохранить пароль";
    passwordLabel.hidden = false;
    passwordInput.required = true;
    passwordInput.autocomplete = "new-password";
  }
  say("");
}
function updateAccountButton() {
  if (!openButton) return;
  openButton.textContent = currentUser ? "Выйти" : "Войти";
  openButton.title = currentUser ? currentUser.email : "Войти или зарегистрироваться";
}
function getLocalChats() {
  try {
    var value = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (e) { return []; }
}
function setLocalChats(chats) {
  isApplyingRemote = true;
  try { localStorage.setItem(CHAT_KEY, JSON.stringify(chats)); }
  finally { isApplyingRemote = false; }
}
function mergeChats(remote, local) {
  var byId = new Map();
  (remote || []).forEach(function (chat) { byId.set(String(chat.id), chat); });
  (local || []).forEach(function (chat) {
    if (!byId.has(String(chat.id))) byId.set(String(chat.id), chat);
  });
  return Array.from(byId.values());
}
async function loadRemoteChats(userId) {
  var result = await client.from("chats")
    .select("client_id,title,messages,created_at,updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (result.error) throw result.error;
  return (result.data || []).map(function (row) {
    return {
      id: row.client_id,
      title: row.title || "Новый диалог",
      messages: Array.isArray(row.messages) ? row.messages : [],
      created_at: row.created_at,
      updated_at: row.updated_at
    };
  });
}
async function syncChats() {
  if (!client || !currentUser || isApplyingRemote) return;
  var chats = getLocalChats();
  var rows = chats.map(function (chat) {
    return {
      user_id: currentUser.id,
      client_id: String(chat.id),
      title: String(chat.title || "Новый диалог").slice(0, 200),
      messages: Array.isArray(chat.messages) ? chat.messages : [],
      updated_at: new Date().toISOString()
    };
  });
  if (rows.length) {
    var saved = await client.from("chats").upsert(rows, { onConflict: "user_id,client_id" });
    if (saved.error) throw saved.error;
  }
  var existing = await client.from("chats").select("client_id").eq("user_id", currentUser.id);
  if (existing.error) throw existing.error;
  var keep = new Set(chats.map(function (chat) { return String(chat.id); }));
  var obsolete = (existing.data || []).map(function (row) { return row.client_id; })
    .filter(function (id) { return !keep.has(id); });
  if (obsolete.length) {
    var removed = await client.from("chats").delete().eq("user_id", currentUser.id).in("client_id", obsolete);
    if (removed.error) throw removed.error;
  }
}
function scheduleSync() {
  if (!currentUser || isApplyingRemote) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(function () {
    syncChats().catch(function (error) {
      console.error("Supabase chat sync:", error);
      say("Не удалось синхронизировать историю: " + (error.message || "ошибка"));
    });
  }, 650);
}

if (!client) {
  window.__authReady = Promise.resolve();
  say("Не загрузилась библиотека Supabase. Обнови страницу.");
  throw new Error("Supabase JS client unavailable");
}

var originalSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function (key, value) {
  originalSetItem.call(this, key, value);
  if (key === CHAT_KEY) scheduleSync();
};

openButton.addEventListener("click", async function () {
  if (currentUser) {
    openButton.disabled = true;
    var result = await client.auth.signOut();
    openButton.disabled = false;
    if (result.error) { say(result.error.message, true); return; }
    currentUser = null;
    setLocalChats([]);
    updateAccountButton();
    window.location.reload();
  } else {
    setMode("login");
    show();
  }
});
closeButton.addEventListener("click", hide);
overlay.addEventListener("click", function (event) { if (event.target === overlay) hide(); });
registerButton.addEventListener("click", function () { setMode("register"); });
forgotButton.addEventListener("click", function () { setMode("forgot"); });

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  submitButton.disabled = true;
  say("Подожди…");
  var email = emailInput.value.trim();
  var password = passwordInput.value;
  var result;
  try {
    if (mode === "register") {
      result = await client.auth.signUp({
        email: email,
        password: password,
        options: { emailRedirectTo: window.location.origin + window.location.pathname }
      });
      if (result.error) throw result.error;
      say("Аккаунт создан. Проверь почту и перейди по ссылке подтверждения.");
    } else if (mode === "login") {
      result = await client.auth.signInWithPassword({ email: email, password: password });
      if (result.error) throw result.error;
      currentUser = result.data.user;
      updateAccountButton();
      var localChats = getLocalChats();
      var remoteChats = await loadRemoteChats(currentUser.id);
      setLocalChats(mergeChats(remoteChats, localChats));
      await syncChats();
      window.location.reload();
    } else if (mode === "forgot") {
      result = await client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname
      });
      if (result.error) throw result.error;
      say("Письмо для восстановления отправлено на почту.");
    } else if (mode === "reset") {
      result = await client.auth.updateUser({ password: password });
      if (result.error) throw result.error;
      say("Пароль изменён. Теперь можно войти.");
      setMode("login");
      passwordInput.value = "";
    }
  } catch (error) {
    say(error.message || "Произошла ошибка", true);
  } finally {
    submitButton.disabled = false;
  }
});

window.__authReady = (async function () {
  var sessionResult = await client.auth.getSession();
  if (sessionResult.error) throw sessionResult.error;
  var session = sessionResult.data.session;
  if (session && session.user) {
    currentUser = session.user;
    var localChats = getLocalChats();
    var remote = await loadRemoteChats(currentUser.id);
    setLocalChats(mergeChats(remote, localChats));
    await syncChats();
  }
  updateAccountButton();

  if (window.location.hash.indexOf("type=recovery") !== -1) {
    setMode("reset");
    show();
  }

  client.auth.onAuthStateChange(function (event, sessionData) {
    currentUser = sessionData && sessionData.user ? sessionData.user : null;
    updateAccountButton();
    if (event === "PASSWORD_RECOVERY") {
      setMode("reset");
      show();
    }
  });
})();

window.addEventListener("online", function () {
  if (currentUser) syncChats().catch(function (error) { console.error(error); });
});
})();