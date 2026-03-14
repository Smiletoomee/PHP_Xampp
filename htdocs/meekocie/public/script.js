// MeeKocie

const API_BASE = "https://localhost:444";

//////////////////////// DOM shortcuts////////////////////
//////////////////////////////////////////////////////////

const $ = (id) => document.getElementById(id);

const loginView = $("loginView");
const registerView = $("registerView");
const resetView = $("resetView");
const mainView = $("mainView");

const loginForm = $("loginForm");
const loginInput = $("loginInput");
const loginPassword = $("loginPassword");
const loginSubmit = $("loginSubmit");
const loginMsg = $("loginMsg");

const linkToRegister = $("linkToRegister");
const linkToReset = $("linkToReset");
const backToLogin1 = $("backToLogin1");
const backToLogin2 = $("backToLogin2");

const regLogin = $("regLogin");
const regEmail = $("regEmail");
const regPass = $("regPass");
const regPass2 = $("regPass2");
const regAgree = $("regAgree");
const registerBtn = $("registerBtn");
const regMsg = $("regMsg");

const resetEmail = $("resetEmail");
const resetBtn = $("resetBtn");
const resetMsg = $("resetMsg");

const btnMyCars = $("btnMyCars");
const btnAddCar = $("btnAddCar");
const btnDelete = $("btnDelete");
const btnLogout = $("btnLogout");

const btnAddClient = $("btnAddClient");
const addClientModal = $("addClientModal");
const addClientClose = $("addClientClose");
const newClientLogin = $("newClientLogin");
const newClientEmail = $("newClientEmail");
const newClientPass = $("newClientPass");
const newClientIsAdmin = $("newClientIsAdmin");
const saveNewClient = $("saveNewClient");

const addClientMsg = $("addClientMsg");

const confirmDeleteModal = $("confirmDeleteModal");
const deleteClientLabel = $("deleteClientLabel");
const confirmDeleteYes = $("confirmDeleteYes");
const confirmDeleteNo = $("confirmDeleteNo");

const vehicleList = $("vehicleList");
const clientList = $("clientList");
const clientListInner = $("clientListInner");

const adminAddBox = $("adminAddBox");
const assignToUser = $("assignToUser");
const adminAddBtn = $("adminAddBtn");
const a_reg = $("a_reg");
const a_model = $("a_model");
const a_rok = $("a_rok");
const a_vin = $("a_vin");
const a_engineCap = $("a_engineCap");

const firstCarModal = $("firstCarModal");
const firstCarClose = $("firstCarClose");
const firstCarSave = $("firstCarSave");
const f_reg = $("f_reg");
const f_model = $("f_model");
const f_vin = $("f_vin");
const f_engineCap = $("f_engineCap");

const topMsg = $("topMsg");

/////////////// State //////////////////
///////////////////////////////////////

let me = null; // {id,email,role}
let isAdmin = false;
let backendAvailable = true;

// Local fallback storage keys
const STORAGE_USERS = "ws_users_v1";
const STORAGE_VEH = "ws_vehicles_v1";

let localUsers = {};
let localVehicles = {};

//////////////// Utility helpers//////////////////////////
////////////////////////////////////////////////////////

function escapeHtml(s) {
  if (s === null || s === undefined) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function showTop(text) {
  if (!topMsg) return;
  topMsg.textContent = text;
  topMsg.style.display = "block";
  setTimeout(() => {
    topMsg.style.display = "none";
  }, 3000);
}

function showMsg(el, text, ok = false) {
  if (!el) return;
  el.textContent = text || "";
  el.classList.remove("error", "success");
  if (text) el.classList.add(ok ? "success" : "error");
}

function clearAllMsgs() {
  [loginMsg, regMsg, resetMsg, addClientMsg].forEach((e) => {
    if (e) {
      e.textContent = "";
      e.classList.remove("error", "success");
    }
  });
}

function autogrowTextarea(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = el.scrollHeight + "px";
  el.addEventListener("input", () => {
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  });
}

function sanitizeVehicle(v) {
  if (!v) return {};
  for (let k in v) {
    if (typeof v[k] === "string") {
      v[k] = v[k].replace(/–|—/g, "-").replace(/�/g, "").trim();
      if (v[k] === "-" || v[k] === "–" || v[k] === "—") v[k] = "";
    }
  }
  if (v.oilKm !== undefined) {
    const n = Number(String(v.oilKm).replace(",", "."));
    v.oilKm = Number.isFinite(n) && !isNaN(n) ? String(n) : "";
  }
  return v;
}

/////////////////// API helper/////////////////////////
///////////////////////////////////////////////////

async function checkLogin() {
  const me = await api("me");
  if (!me.error) {
    // użytkownik jest zalogowany, możesz ustawić globalny stan
    window.currentUser = me.user;
    console.log("Zalogowany użytkownik", me.user);
  } else {
    window.currentUser = null;
  }
}

async function api(endpoint = "", method = "GET", body = null) {
  // Upewniamy się, że API_BASE nie kończy się na slash
  const base = API_BASE.replace(/\/+$/, "");

  // --- Budujemy URL obsługujący slash'e w endpoint (admin/users, vehicles/123, admin/users/123)
  let url;
  const parts = String(endpoint || "")
    .split("/")
    .filter(Boolean); // rozbijamy endpoint na części

  if (parts.length === 0) {
    url = `${base}/api.php`;
  } else if (parts.length === 1) {
    // np. "vehicles" -> ?action=vehicles
    url = `${base}/api.php?action=${encodeURIComponent(parts[0])}`;
  } else if (parts.length === 2) {
    // dwie części: "admin/users" -> ?action=admin&sub=users
    // lub "vehicles/123" -> ?action=vehicles&id=123  (jeżeli druga część jest liczbą)
    const [a, b] = parts;
    if (/^\d+$/.test(b)) {
      url = `${base}/api.php?action=${encodeURIComponent(
        a
      )}&id=${encodeURIComponent(b)}`;
    } else {
      url = `${base}/api.php?action=${encodeURIComponent(
        a
      )}&sub=${encodeURIComponent(b)}`;
    }
  } else {
    // trzy lub więcej części: interpretujemy jako action=sub&id (admin/users/123)
    // mapujemy: parts[0] -> action, parts[1] -> sub, last -> id
    const action = parts[0];
    const sub = parts[1];
    const last = parts[parts.length - 1];
    if (/^\d+$/.test(last)) {
      url = `${base}/api.php?action=${encodeURIComponent(
        action
      )}&sub=${encodeURIComponent(sub)}&id=${encodeURIComponent(last)}`;
    } else {
      // fallback: po prostu zakoduj cały endpoint jako action
      url = `${base}/api.php?action=${encodeURIComponent(endpoint)}`;
    }
  }

  const opts = {
    method: method.toUpperCase(),
    headers: {},
    credentials: "include", // ciasteczka dla sesji
  };

  // Dodanie bearer token jeśli jest w localStorage
  const token = localStorage.getItem("token");
  if (token) opts.headers["Authorization"] = "Bearer " + token;

  // Obsługa body
  if (body) {
    if (body instanceof FormData) {
      opts.body = body;
      // fetch sam ustawi Content-Type dla FormData
    } else {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
  }

  try {
    const res = await fetch(url, opts);
    const text = await res.text();

    // Logowanie w konsoli dla debugowania
    console.log("API URL:", url);
    console.log("HTTP status:", res.status);
    console.log("RAW RESPONSE:", text);

    try {
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) return { ...data, status: res.status, ok: false };
      return data;
    } catch (e) {
      // Nie udało się sparsować JSON
      if (!res.ok)
        return { error: "HTTP error", status: res.status, raw: text };
      return { raw: text };
    }
  } catch (e) {
    console.error("API network error", e);
    return { error: "network", details: e.message || String(e) };
  }
}

/////////////////////Auth helpers///////////////////
/////////////////////////////////////////////////

function setToken(t) {
  if (!t) localStorage.removeItem("token");
  else localStorage.setItem("token", t);
}

function getToken() {
  return localStorage.getItem("token");
}

function saveLocalUser(u) {
  if (!u) return;
  try {
    localStorage.setItem("user", JSON.stringify(u));
    localStorage.setItem("logged", "1");
  } catch (e) {}
  me = { email: u.email, role: "client" }; // zawsze client, jeśli nie admin
  isAdmin = !!u.admin; // tylko jeśli u.admin=true, reszta = false
}

function loadLocalUser() {
  const raw = localStorage.getItem("user");
  if (!raw) return null;
  try {
    const u = JSON.parse(raw);
    me = { email: u.email, role: u.admin ? "admin" : "client" };
    isAdmin = !!u.admin;
    return u;
  } catch (e) {
    return null;
  }
}

function clearLocalUser() {
  localStorage.removeItem("user");
  localStorage.removeItem("logged");
}

function localLogin(identifier, password) {
  if (!identifier) return null;
  if (localUsers[identifier] && localUsers[identifier].pass === password)
    return localUsers[identifier];
  for (let k in localUsers) {
    const u = localUsers[k];
    if (
      u &&
      u.login &&
      u.login.toLowerCase() === identifier.toLowerCase() &&
      u.pass === password
    )
      return u;
  }
  return null;
}

/////////////// UI: show/hide views////////////////////////
/////////////////////////////////////////////////////////////

function hideAllPanels() {
  try {
    clientList?.classList.add("hidden");
    adminAddBox?.classList.add("hidden");
    addClientModal?.classList.add("hidden");
  } catch (e) {
    console.warn("hideAllPanels error", e);
  }
}

function showLogin() {
  loginView &&
    ((loginView.style.display = ""), loginView.classList.remove("hidden"));
  registerView &&
    ((registerView.style.display = "none"),
    registerView.classList.add("hidden"));
  resetView &&
    ((resetView.style.display = "none"), resetView.classList.add("hidden"));
  mainView &&
    ((mainView.style.display = "none"), mainView.classList.add("hidden"));
  clearAllMsgs();
  if (loginInput) loginInput.value = "";
  if (loginPassword) loginPassword.value = "";
}

/// Tak wiem można by to zrobić we wspólnej funkcji ///

function showRegister() {
  loginView &&
    ((loginView.style.display = "none"), loginView.classList.add("hidden"));
  registerView &&
    ((registerView.style.display = ""),
    registerView.classList.remove("hidden"));
  resetView &&
    ((resetView.style.display = "none"), resetView.classList.add("hidden"));
  mainView &&
    ((mainView.style.display = "none"), mainView.classList.add("hidden"));
  clearAllMsgs();
}

function showReset() {
  loginView &&
    ((loginView.style.display = "none"), loginView.classList.add("hidden"));
  registerView &&
    ((registerView.style.display = "none"),
    registerView.classList.add("hidden"));
  resetView &&
    ((resetView.style.display = ""), resetView.classList.remove("hidden"));
  mainView &&
    ((mainView.style.display = "none"), mainView.classList.add("hidden"));
  clearAllMsgs();
}

async function showMain() {
  // hide auth views
  loginView.style.display = "none";
  registerView.style.display = "none";
  resetView.style.display = "none";
  mainView.style.display = "";
  mainView.classList.remove("hidden");

  // jeśli admin, pokazuj pełne menu
  if (isAdmin) {
    btnAddCar.classList.remove("hidden");
    btnAddClient.classList.remove("hidden");
    btnMyCars.textContent = "Wszystkie samochody";
  } else {
    // zwykły użytkownik
    btnAddCar.classList.add("hidden");
    btnAddClient.classList.add("hidden");
    btnMyCars.textContent = "Moje samochody";
  }

  await refreshUI?.();
  await showMyCars?.();
}

////////////////////wire nav links safely//////////////////////
//////////////////////////////////////////////////////////////0

linkToRegister?.addEventListener("click", (e) => {
  e.preventDefault();
  showRegister();
});
linkToReset?.addEventListener("click", (e) => {
  e.preventDefault();
  showReset();
});
backToLogin1?.addEventListener("click", (e) => {
  e.preventDefault();
  showLogin();
});
backToLogin2?.addEventListener("click", (e) => {
  e.preventDefault();
  showLogin();
});

function displayClientList(users) {
  const box = document.getElementById("clientListInner");
  if (!box) return;

  // Czyścimy zawartość
  box.textContent = "";

  if (!Array.isArray(users) || users.length === 0) {
    const p = document.createElement("p");
    p.textContent = "Brak danych klientów.";
    box.appendChild(p);
    return;
  }

  users.forEach((u) => {
    const row = document.createElement("div");
    row.className = "client-row";

    const info = document.createElement("b");
    info.textContent = u.login;
    row.appendChild(info);

    row.appendChild(
      document.createTextNode(` (${u.email}) – rola: ${u.role} `)
    );

    const cnt = document.createElement("span");
    cnt.style.color = "#888";
    cnt.style.marginLeft = "10px";
    cnt.textContent = `Pojazdów: ${u.cnt || 0}`;
    row.appendChild(cnt);

    const btn = document.createElement("button");
    btn.className = "small secondary";
    btn.textContent = "Usuń";
    btn.addEventListener("click", () => openConfirmDelete(u.id));
    row.appendChild(btn);

    box.appendChild(row);
  });
}

/////////Registration////
//////////////////////////
registerBtn?.addEventListener("click", async (e) => {
  e?.preventDefault();
  showMsg(regMsg, "");
  const login = (regLogin.value || "").trim();
  const email = (regEmail.value || "").trim().toLowerCase();
  const pass = regPass.value || "";
  const pass2 = regPass2.value || "";
  const agreed = !!regAgree.checked;
  if (!login || login.length < 3) {
    showMsg(regMsg, "Pole login nie może być puste. Min. 3 znaki.");
    return;
  }
  if (!email || email.indexOf("@") === -1) {
    showMsg(regMsg, "Adres e-mail ma niepoprawny format.");
    return;
  }
  if (pass.length < 8) {
    showMsg(regMsg, "Hasło musi mieć co najmniej 8 znaków.");
    return;
  }
  if (pass !== pass2) {
    showMsg(regMsg, "Hasła nie są identyczne.");
    return;
  }
  if (!agreed) {
    showMsg(regMsg, "Musisz zaakceptować regulamin.");
    return;
  }

  const res = await api("register", "POST", { login, email, password: pass });
  if (res?.token) {
    setToken(res.token);
    backendAvailable = true;
    await loadMe();
    showTop("Zarejestrowano i zalogowano.");
    showMain();
    return;
  }

  showMsg(
    regMsg,
    res && res.error
      ? res.error || "HTTP " + (res.status || "error")
      : "Błąd rejestracji"
  );
});

////////////// Reset (symulacja)///////////////////
/////////////////////////////////////////////////////////

resetBtn?.addEventListener("click", (e) => {
  e?.preventDefault();
  const mail = (resetEmail.value || "").trim().toLowerCase();
  if (!mail) {
    showMsg(resetMsg, "Podaj e-mail.");
    return;
  }
  showMsg(resetMsg, "Na Twój e-mail wysłano link resetujący.", true);
});

//////////////// Login///////////////////
////////////////////// ///////////////////
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await doLogin();
  });
} else {
  loginSubmit?.addEventListener("click", doLogin);
}

async function doLogin() {
  showMsg(loginMsg, "");
  const identifier = (loginInput.value || "").trim();
  const pass = (loginPassword.value || "").trim();
  if (!identifier || identifier.length < 1) {
    showMsg(loginMsg, "Pole login nie może być puste.");
    return;
  }
  if (!pass) {
    showMsg(loginMsg, "Hasło nie może być puste.");
    return;
  }

  const payload = {};
  if (identifier.indexOf("@") !== -1) payload.email = identifier;
  else payload.login = identifier;
  payload.password = pass;

  const res = await api("login", "POST", payload);

  if (res?.token) {
    setToken(res.token);
    backendAvailable = true;
    await loadMe();

    // DODAJ zapis użytkownika w localStorage, żeby init działał
    if (me) {
      localStorage.setItem(
        "user",
        JSON.stringify({
          email: me.email,
          login: me.login || identifier,
          admin: isAdmin,
        })
      );
    }

    showTop("Zalogowano pomyślnie.");
    await showMain();
    await maybeShowFirstCar();
    return;
  }

  if (res?.error === "network") {
    const u = localLogin(identifier, pass);
    if (u) {
      saveLocalUser(u);
      showTop("Zalogowano lokalnie (fallback).");
      await showMain();
      return;
    } else {
      showMsg(
        loginMsg,
        "Błąd sieci i brak konta lokalnego lub nieprawidłowe dane."
      );
      return;
    }
  }

  const msg =
    res && res.error
      ? res.error ||
        (res.data && res.data.error) ||
        "status:" + (res.status || "err")
      : "Błędne dane logowania.";
  showMsg(loginMsg, String(msg));
}

loginPassword?.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    doLogin();
  }
});
loginInput?.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    doLogin();
  }
});

// ///Logout & delete own account guidance///////////////////
////////////////////////////////////////////////////////
btnLogout?.addEventListener("click", () => {
  setToken(null);
  clearLocalUser();
  me = null;
  isAdmin = false;

  // ukrycie widoków
  showLogin();
  showMsg(loginMsg, "");

  // ukrycie i wyczyszczenie modali
  const genericModal = document.getElementById("genericModal");
  const modalBody = document.getElementById("genericModalBody");
  if (genericModal) genericModal.classList.add("hidden");
  if (modalBody) modalBody.innerHTML = "";

  const firstCarModal = document.getElementById("firstCarModal");
  if (firstCarModal) firstCarModal.classList.add("hidden");

  // inne ewentualne modale
  if (addClientModal) addClientModal.classList.add("hidden");
  if (confirmDeleteModal) confirmDeleteModal.classList.add("hidden");

  showTop("Wylogowano");
});

btnDelete?.addEventListener("click", async function () {
  if (!me) return alert("Brak zalogowanego użytkownika.");
  if (isAdmin) return alert("Admin nie może usuwać własnego konta.");
  if (!confirm("Usunąć konto?")) return;

  // lokalne usuwanie
  delete localUsers[me.email];
  delete localVehicles[me.email];
  clearLocalUser();
  setToken(null);
  showLogin();
  showTop("Konto zostało usunięte.");
});

/////// ADMIN: client DB, populateAssignList (single implementation)////////
/////////////////////////////////////////////////////////////////////

// Ensure button handlers are set (replace old btnAddCar listener if present)
btnAddCar?.addEventListener("click", (e) => {
  e?.preventDefault?.();
  // Toggle adminAddBox; hide client list so focus jest na formularzu
  if (clientList) clientList.classList.add("hidden");
  if (vehicleList) vehicleList.classList.add("hidden");
  if (adminAddBox) adminAddBox.classList.toggle("hidden");
});

// Fix close button on addClientModal
addClientClose?.addEventListener("click", (e) => {
  e?.preventDefault?.();
  addClientModal?.classList.add("hidden");
  // clear possible temporary messages
  addClientMsg && (addClientMsg.textContent = "");
});

btnAddClient?.addEventListener("click", () => {
  if (isAdmin) addClientModal?.classList.remove("hidden");
});

btnMyCars?.addEventListener("click", async (e) => {
  e?.preventDefault?.();
  // hide admin-only panels
  adminAddBox?.classList.add("hidden");
  clientList?.classList.add("hidden");
  // show the vehicles list (all cars for admin, own for client)
  await showMyCars();
});

saveNewClient?.addEventListener("click", async () => {
  addClientMsg.textContent = "";

  const login = (newClientLogin.value || "").trim();
  const email = (newClientEmail.value || "").trim().toLowerCase();
  const password = (newClientPass.value || "").trim();
  const admin = !!newClientIsAdmin.checked;

  if (!login || login.length < 3)
    return showMsg(addClientMsg, "Login musi mieć co najmniej 3 znaki.");

  if (!email || !email.includes("@"))
    return showMsg(addClientMsg, "Podaj poprawny adres email.");

  if (!password || password.length < 8)
    return showMsg(addClientMsg, "Hasło musi mieć co najmniej 8 znaków.");

  // --- Wyślij do backendu ---
  const res = await api("admin/users", "POST", {
    login,
    email,
    password,
    admin,
  });

  if (res && res.success) {
    showMsg(addClientMsg, "Klient został dodany.", true);
    addClientModal.classList.add("hidden");
    await displayClientList();
    await populateAssignList();
    return;
  }

  showMsg(addClientMsg, res?.error || "Nie udało się dodać klienta.");
});

async function showAdminAddCar() {
  hideAllPanels();
  adminAddBox?.classList.remove("hidden");
  await populateAssignList();
}

// populateAssignList unified implementation (uses backend then local fallback)
// funkcja odświeżająca listę użytkowników
// odświeża listę użytkowników z backendu
async function refreshAssignList() {
  if (!assignToUser) return;

  assignToUser.innerHTML = "<option>Ładowanie...</option>";

  try {
    const res = await api("admin/users", "GET");
    const users = res?.users || [];

    assignToUser.innerHTML = "";

    users.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u.id;
      opt.textContent = `${u.login} (${u.email})`;
      assignToUser.appendChild(opt);
    });

    if (users.length > 0) assignToUser.value = users[0].id;
  } catch (err) {
    assignToUser.innerHTML = "<option>Błąd ładowania użytkowników</option>";
    console.error("Nie udało się pobrać użytkowników:", err);
  }
}

// odśwież listę przy kliknięciu na dropdown
assignToUser?.addEventListener("click", async () => {
  await refreshAssignList();
});

////////////First-car modal behavior////////////
///////////////////////////////////////////////

async function maybeShowFirstCar() {
  if (!me) return;
  if (me.role === "client") {
    firstCarModal?.classList.add("hidden");
    return;
  }
  const res = await api("vehicles", "GET");
  if (res && res.vehicles && Array.isArray(res.vehicles)) {
    if (res.vehicles.length === 0) firstCarModal?.classList.remove("hidden");
    else firstCarModal?.classList.add("hidden");
    return;
  }
  if (res && res.error === "network") {
    const email = me.email || me;
    const arr = localVehicles[email] || [];
    if (
      arr.length === 0 &&
      (!localUsers[email] || !localUsers[email].firstCarDismissed)
    )
      firstCarModal?.classList.remove("hidden");
    else firstCarModal?.classList.add("hidden");
    return;
  }
  firstCarModal?.classList.add("hidden");
}

firstCarClose?.addEventListener("click", function () {
  if (me && me.email && localUsers[me.email]) {
    localUsers[me.email].firstCarDismissed = true;
    localStorage.setItem(STORAGE_USERS, JSON.stringify(localUsers));
  }
  firstCarModal?.classList.add("hidden");
});

firstCarSave?.addEventListener("click", async function () {
  const reg = (f_reg.value || "").trim();
  const model = (f_model.value || "").trim();
  if (!reg || !model) {
    alert("Rejestracja i model są wymagane");
    return;
  }
  const payload = {
    registration: reg,
    model: model,
    vin: (f_vin.value || "").trim(),
    engineCap: (f_engineCap.value || "").trim(),
  };
  const res = await api("vehicles", "POST", payload);
  if (res && res.success) {
    showTop("Pojazd zapisany.");
    firstCarModal?.classList.add("hidden");
    await refreshUI();
    return;
  }
  if (res && res.error === "network") {
    const email = me && me.email ? me.email : null;
    if (!email) {
      alert("Brak lokalnego użytkownika do przypisania pojazdu");
      return;
    }
    if (!localVehicles[email]) localVehicles[email] = [];
    localVehicles[email].push({
      reg,
      model,
      vin: (f_vin.value || "").trim(),
      engineCap: (f_engineCap.value || "").trim(),
      rok: "",
      historia: "",
      naprawa: "",
      koszt: "",
      uwagi: "",
      opony: "",
      silnik: "",
      przebieg: "",
      oilKm: "",
      filterAir: "",
      filterCabin: "",
      filterFuel: "",
    });
    localUsers[email].firstCarDismissed = true;
    localStorage.setItem(STORAGE_USERS, JSON.stringify(localUsers));
    localStorage.setItem(STORAGE_VEH, JSON.stringify(localVehicles));
    firstCarModal?.classList.add("hidden");
    await refreshUI();
    return;
  }
  alert(res && res.error ? res.error : "Błąd dodawania pojazdu");
});

/////////////// Admin add vehicle (single, robust handler)////////////
///////////////////////////////////////////////////////////////////

adminAddBtn?.addEventListener("click", async () => {
  if (!isAdmin) return alert("Tylko admin może przypisywać pojazdy.");
  if (!assignToUser) return alert("Brak listy użytkowników.");

  const reg = (a_reg.value || "").trim();
  const model = (a_model.value || "").trim();
  if (!reg || !model) return alert("Wpisz minimum rejestrację i model");

  // gather all fields
  const payload = {
    // owner: if assignToUser value is numeric -> user_id, otherwise backend may accept user_email
    registration: reg,
    model: model,
    rok: (a_rok.value || "").trim(),
    vin: (a_vin.value || "").trim(),
    engineCap: (a_engineCap.value || "").trim(),
    historia: (a_historia.value || "").trim(),
    naprawa: (a_naprawa.value || "").trim(),
    koszt: (a_koszt.value || "").trim(),
    uwagi: (a_uwagi.value || "").trim(),
    opony: (a_opony.value || "").trim(),
    silnik: (a_silnik.value || "").trim(),
    przebieg: (a_przebieg.value || "").trim(),
    oilKm: (a_oilKm.value || "").trim(),
    filterAir: (a_filterAir.value || "").trim(),
    filterCabin: (a_filterCabin.value || "").trim(),
    filterFuel: (a_filterFuel.value || "").trim(),
  };

  const selected = assignToUser.options[assignToUser.selectedIndex];
  if (selected) {
    const val = selected.value;
    if (!isNaN(Number(val))) payload.user_id = Number(val);
    else payload.user_email = val;
  }

  const res = await api("vehicles", "POST", payload);
  if (res && res.success) {
    showTop("Pojazd dodany klientowi.");
    // clear inputs
    [
      "a_reg",
      "a_model",
      "a_rok",
      "a_vin",
      "a_engineCap",
      "a_przebieg",
      "a_oilKm",
      "a_opony",
      "a_silnik",
      "a_koszt",
      "a_filterAir",
      "a_filterCabin",
      "a_filterFuel",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    ["a_historia", "a_naprawa", "a_uwagi"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    await refreshUI();
    return;
  }

  if (res && res.error === "network") {
    // local fallback: find emailKey from selected option or value
    let emailKey = null;
    if (selected && isNaN(Number(selected.value))) emailKey = selected.value;
    else if (selected) {
      const m = (selected.textContent || "").match(/\(([^)]+)\)/);
      if (m) emailKey = m[1];
    }
    if (!emailKey)
      return alert("Nie mogę odnaleźć lokalnego użytkownika docelowego.");
    localVehicles[emailKey] = localVehicles[emailKey] || [];
    localVehicles[emailKey].push(Object.assign({}, payload));
    localStorage.setItem(STORAGE_VEH, JSON.stringify(localVehicles));
    showTop("Pojazd dodany lokalnie (fallback).");
    await refreshUI();
    return;
  }

  alert(
    res && res.error
      ? res.error + (res.message ? ": " + res.message : "")
      : "Błąd zapisu pojazdu."
  );
});

// Confirm delete client logic///
////////////////////////////////

let clientToDelete = null;

function confirmDeleteClient(userIdOrEmail) {
  if (!isAdmin) return;

  clientToDelete = userIdOrEmail;

  (async () => {
    let label = String(userIdOrEmail);

    const users = await fetchUsers();
    const u = users.find(
      (x) => String(x.id) === String(userIdOrEmail) || x.email === userIdOrEmail
    );

    if (u) label = `${u.login} (${u.email})`;

    if (deleteClientLabel) deleteClientLabel.textContent = `Klient: ${label}`;
    if (confirmDeleteModal) confirmDeleteModal.classList.remove("hidden");
  })();
}

// Anulowanie usunięcia
confirmDeleteNo?.addEventListener("click", () => {
  confirmDeleteModal && confirmDeleteModal.classList.add("hidden");
  clientToDelete = null;
});

// Potwierdzenie usunięcia
confirmDeleteYes?.addEventListener("click", async () => {
  if (!clientToDelete) return;

  try {
    let id = clientToDelete;

    // Jeśli podano email zamiast ID, znajdź ID w liście użytkowników
    if (isNaN(Number(id))) {
      const users = await fetchUsers();
      const u = users.find((x) => x.email === clientToDelete);
      if (!u) throw new Error("Nie znaleziono klienta");
      id = u.id;
    }

    // Wywołanie API do usunięcia klienta
    const res = await api(`admin/users/${id}`, "DELETE");

    if (res && res.success) {
      showTop("Klient usunięty.");
      confirmDeleteModal && confirmDeleteModal.classList.add("hidden");
      clientToDelete = null;
      await displayClientList();
      await populateAssignList();
      return;
    }

    // Jeśli wystąpił błąd
    throw new Error(res?.error || "Błąd sieci");
  } catch (err) {
    alert(
      `Błąd usuwania klienta: ${err.message}. Upewnij się, że masz uprawnienia admina lub spróbuj ponownie.`
    );
    confirmDeleteModal && confirmDeleteModal.classList.add("hidden");
    clientToDelete = null;
  }
});

////////// Fetch me / users / refresh UI / vehicles rendering/////////////
//////////////////////////////////////////////////////////////////////

async function loadMe() {
  const token = getToken();
  if (!token) {
    const local = loadLocalUser();
    if (local) {
      me = {
        email: local.email,
        id: null,
        role: local.admin ? "admin" : "client",
      };
      isAdmin = local.admin;
      return true;
    }
    return false;
  }
  const res = await api("me", "GET");
  if (res && res.user) {
    me = res.user;
    isAdmin = me.role === "admin";
    backendAvailable = true;
    return true;
  }
  if (res && res.error === "network") {
    backendAvailable = false;
    const local = loadLocalUser();
    if (local) {
      me = {
        email: local.email,
        id: null,
        role: local.admin ? "admin" : "client",
      };
      isAdmin = local.admin;
      return true;
    }
    return false;
  }
  if (res && res.status === 401) {
    setToken(null);
    me = null;
    isAdmin = false;
  }
  return false;
}

async function fetchUsers() {
  if (!isAdmin && !(me && me.role === "admin")) return [];
  const res = await api("admin/users", "GET");
  if (res && res.users) return res.users;
  if (res && res.error === "network") {
    const arr = [];
    for (let k in localUsers) {
      if (k === "admin@local") continue;
      const u = localUsers[k];
      arr.push({
        id: k,
        login: u.login,
        email: u.email,
        role: u.admin ? "admin" : "client",
        cnt: (localVehicles[k] || []).length,
      });
    }
    return arr;
  }
  return [];
}

// REPLACE existing refreshUI() with this
async function refreshUI() {
  if (!me) await loadMe();
  const adminCheck = me && isAdmin;

  // widoczność przycisków
  btnAddCar.classList.toggle("hidden", !adminCheck);
  btnAddClient.classList.toggle("hidden", !adminCheck);

  // hide admin panels
  adminAddBox.classList.add("hidden");

  if (adminCheck) {
    await displayClientList(); // admin widzi wszystkich klientów
  } else {
    await showMyCars(); // zwykły użytkownik widzi tylko swoje pojazdy
  }
}

function renderClientsForAdmin(users, vehiclesByUser) {
  if (!vehicleList) return;
  vehicleList.innerHTML = "";

  users
    .filter((u) => u.email !== "admin@admin.com" && u.email !== "admin@local")
    .forEach((u) => {
      const cars = vehiclesByUser[u.id] || [];

      const div = document.createElement("div");
      div.className = "vehicle-row";

      const bubble = document.createElement("div");
      bubble.className = "vehicle-bubble";
      bubble.innerHTML = `<b>${escapeHtml(u.login)}</b> (${escapeHtml(
        u.email
      )})<br>Auta: ${cars.length}`;
      div.appendChild(bubble);

      const actions = document.createElement("div");
      actions.style = "margin-top:10px; display:flex; gap:10px;";

      const btnProfile = document.createElement("button");
      btnProfile.className = "small green";
      btnProfile.textContent = "Podgląd profilu";
      btnProfile.onclick = () => openUserProfile(u.id);
      actions.appendChild(btnProfile);

      const btnDelete = document.createElement("button");
      btnDelete.className = "small secondary";
      btnDelete.textContent = "Usuń konto";
      btnDelete.onclick = () => confirmDeleteClient(u.id);
      actions.appendChild(btnDelete);

      div.appendChild(actions);
      vehicleList.appendChild(div);
    });
}

async function openUserProfile(userKey) {
  const res = await api("vehicles", "GET");
  const vehicles = res?.vehicles || [];

  // userKey może być id (liczba) lub email (string)
  const filtered = vehicles.filter(
    (v) =>
      (v.user_id != null && v.user_id == userKey) || v.user_email === userKey
  );

  const modal = document.getElementById("genericModal");
  const modalBody = document.getElementById("genericModalBody");
  modalBody.innerHTML = "";
  const close = document.getElementById("genericModalClose");

  const title = document.createElement("h3");
  title.textContent = "Pojazdy klienta";
  modalBody.appendChild(title);

  filtered.forEach((v) => {
    const card = document.createElement("div");
    card.className = "small-card";

    const info = document.createElement("b");
    info.textContent = v.registration;
    card.appendChild(info);
    card.appendChild(document.createTextNode(" — " + (v.model || "")));

    const btn = document.createElement("button");
    btn.className = "small green";
    btn.textContent = "Szczegóły";
    btn.onclick = () => {
      console.log("openCarProfile", v.id);
      openCarProfile(v.id);
    };

    card.appendChild(btn);
    modalBody.appendChild(card);
  });

  modal.classList.remove("hidden");

  close.onclick = () => modal.classList.add("hidden");
  modal.onclick = (e) => {
    if (e.target === modal) modal.classList.add("hidden");
  };
}

function createVehicleRow(v) {
  const div = document.createElement("div");
  div.className = "vehicle-row";

  const bubble = document.createElement("div");
  bubble.className = "vehicle-bubble";
  bubble.innerHTML = `
        <b>${v.registration}</b><br>
        ${v.model || ""}
    `;

  const btn = document.createElement("button");
  btn.className = "small green";
  btn.textContent = "Szczegóły";
  btn.dataset.car = v.id;
  btn.addEventListener("click", () => openCarProfile(v.id));

  const wrapper = document.createElement("div");
  wrapper.style.marginTop = "10px";
  wrapper.appendChild(btn);

  div.appendChild(bubble);
  div.appendChild(wrapper);

  return div;
}

function createCarDetailsForm(v, editable = false) {
  const wrapper = document.createElement("div");

  const fields = [
    { key: "registration", label: "Rejestracja" },
    { key: "model", label: "Model" },
    { key: "rok", label: "Rok" },
    { key: "vin", label: "VIN" },
    { key: "engineCap", label: "Pojemność" },
    { key: "przebieg", label: "Przebieg" },
    { key: "opony", label: "Opony" },
    { key: "silnik", label: "Silnik" },
    { key: "koszt", label: "Koszt" },
    { key: "uwagi", label: "Uwagi" },
  ];

  fields.forEach((f) => {
    const row = document.createElement("div");
    row.style.marginBottom = "10px";

    const label = document.createElement("label");
    label.textContent = f.label + ":";
    row.appendChild(label);

    if (editable) {
      const input = document.createElement("input");
      input.type = "text";
      input.value = v[f.key] || "";
      input.dataset.field = f.key;
      input.style.width = "100%";
      input.style.marginTop = "4px";
      row.appendChild(input);
    } else {
      const p = document.createElement("p");
      p.textContent = v[f.key] || "-";
      p.style.margin = "4px 0 0 0";
      row.appendChild(p);
    }

    wrapper.appendChild(row);
  });

  if (editable) {
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Zapisz zmiany";
    saveBtn.className = "small green";
    saveBtn.style.marginTop = "10px";

    saveBtn.onclick = async () => {
      const inputs = wrapper.querySelectorAll("input[data-field]");
      const payload = {};

      inputs.forEach((i) => {
        payload[i.dataset.field] = i.value;
      });

      const res = await api(`vehicles/${v.id}`, "PUT", payload);
      if (res?.success) {
        alert("Zapisano!");
        closeModal();
      } else {
        alert("Błąd podczas zapisu.");
      }
    };

    wrapper.appendChild(saveBtn);
  }

  return wrapper;
}

function openCarEditor(v) {
  const modal = document.getElementById("genericModal");
  const body = document.getElementById("genericModalBody");
  if (!modal || !body) return;

  body.innerHTML = ""; // czyścimy modal

  const title = document.createElement("h3");
  title.textContent = "Edytuj pojazd: " + (v.registration || "");
  body.appendChild(title);

  // Lista pól do edycji
  const fields = [
    "registration",
    "model",
    "rok",
    "vin",
    "engineCap",
    "historia",
    "naprawa",
    "koszt",
    "uwagi",
    "opony",
    "silnik",
    "przebieg",
    "oilKm",
    "filterAir",
    "filterCabin",
    "filterFuel",
  ];

  const form = document.createElement("form");
  form.id = "editVehicleForm";

  fields.forEach((f) => {
    const p = document.createElement("p");

    const label = document.createElement("label");
    label.textContent = f + ": ";
    label.htmlFor = "v_" + f;
    p.appendChild(label);

    const input = document.createElement("input");
    input.id = "v_" + f;
    input.name = f;
    input.value = v[f] || "";
    input.style.width = "100%";
    p.appendChild(input);

    form.appendChild(p);
  });

  const saveBtn = document.createElement("button");
  saveBtn.type = "submit";
  saveBtn.textContent = "Zapisz zmiany";
  saveBtn.className = "small green";
  form.appendChild(saveBtn);

  form.onsubmit = async (e) => {
    e.preventDefault();
    const data = {};
    fields.forEach((f) => {
      data[f] = form[f].value;
    });

    const res = await api(`vehicles/${v.id}`, "PUT", data);
    if (res.success) {
      alert("Pojazd zapisany!");
      modal.classList.add("hidden");
      // odśwież listę pojazdów lub modal główny
    } else {
      alert("Błąd: " + (res.error || "Nieznany"));
    }
  };

  body.appendChild(form);

  modal.classList.remove("hidden");
}

async function openCarProfile(carId) {
  const res = await api(`vehicles/${carId}`, "GET");
  const v = res?.vehicle || res?.vehicles?.[0];
  if (!v) return;

  const modal = document.getElementById("genericModal");
  const body = document.getElementById("genericModalBody");
  const close = document.getElementById("genericModalClose");
  if (!modal || !body || !close) return;

  body.innerHTML = ""; // czyścimy modal

  // Tytuł
  const title = document.createElement("h3");
  title.textContent = v.registration || "Pojazd";
  body.appendChild(title);

  // Lista pól pobranych z bazy
  createInfo(body, "Model", v.model);
  createInfo(body, "Rok", v.rok);
  createInfo(body, "VIN", v.vin);
  createInfo(body, "Pojemność", v.engineCap);
  createInfo(body, "Przebieg", v.przebieg);
  createInfo(body, "Opony", v.opony);
  createInfo(body, "Silnik", v.silnik);
  createInfo(body, "Koszt", v.koszt);
  createInfo(body, "Uwagi", v.uwagi);
  createInfo(body, "Historia", v.historia);
  createInfo(body, "Naprawa", v.naprawa);

  // admin → możliwość edycji
  if (isAdmin) {
    const editBtn = document.createElement("button");
    editBtn.className = "small green";
    editBtn.textContent = "Edytuj pojazd";
    editBtn.onclick = () => openCarEditor(v);
    body.appendChild(editBtn);
  }

  modal.classList.remove("hidden");

  close.onclick = () => modal.classList.add("hidden");
  modal.onclick = (e) => {
    if (e.target === modal) modal.classList.add("hidden");
  };
}

// Helper do generowania linijek <p>
function createInfo(parent, label, value) {
  const p = document.createElement("p");
  const b = document.createElement("b");
  b.textContent = label + ": ";
  p.appendChild(b);
  p.appendChild(document.createTextNode(value || "-"));
  parent.appendChild(p);
}

/////////COOOCKIESSSS/////////////
//////////////////////////////////

document.addEventListener("DOMContentLoaded", async () => {
  const hasUser = await loadMe(); // wczytuje token z localStorage
  if (hasUser) {
    await showMain(); // pokazuje widok zalogowanego użytkownika
  } else {
    showLogin();
  }
});

function renderVehiclesForClient(vehicles) {
  if (!vehicleList) return;
  vehicleList.innerHTML = "";

  if (!vehicles.length) {
    const noCars = document.createElement("div");
    noCars.className = "card";
    noCars.textContent = "Brak pojazdów.";
    vehicleList.appendChild(noCars);
    return;
  }

  vehicles.forEach((v) => {
    const row = document.createElement("div");
    row.className = "vehicle-row";

    const bubble = document.createElement("div");
    bubble.className = "vehicle-bubble";
    bubble.innerHTML = `<b>${v.registration}</b><br>${v.model || ""}`;
    row.appendChild(bubble);

    const actions = document.createElement("div");
    actions.style.marginTop = "10px";

    const btn = document.createElement("button");
    btn.className = "small green";
    btn.textContent = "Szczegóły";
    btn.onclick = () => openCarProfile(v.id);

    actions.appendChild(btn);
    row.appendChild(actions);

    vehicleList.appendChild(row);
  });
}

async function showMyCars() {
  hideAllPanels();
  vehicleList.classList.remove("hidden");

  if (isAdmin) {
    const users = await fetchUsers();
    const res = await api("vehicles", "GET");
    const vehicles = res?.vehicles || [];
    const grouped = {};
    vehicles.forEach((v) => {
      if (!grouped[v.user_id]) grouped[v.user_id] = [];
      grouped[v.user_id].push(v);
    });
    renderClientsForAdmin(users, grouped);
    return;
  }

  // zwykły użytkownik
  const res = await api("vehicles", "GET");
  let vehicles = [];
  if (res?.vehicles) {
    vehicles = res.vehicles.filter(
      (v) => v.user_email === me.email || v.user_id === me.id
    );
  } else {
    // fallback lokalny
    vehicles = localVehicles[me.email] || [];
  }

  renderVehiclesForClient(vehicles);
}

function renderVehicles(vehicles, usersMap = {}) {
  if (!vehicleList) return;
  vehicleList.innerHTML = "";

  if (!vehicles || vehicles.length === 0) {
    const noCars = document.createElement("div");
    noCars.className = "card";
    noCars.textContent = "Brak pojazdów.";
    vehicleList.appendChild(noCars);
    return;
  }

  vehicles.forEach((v) => {
    const card = document.createElement("div");
    card.className = "card";
    card.style.margin = "10px 0";

    const title = document.createElement("h3");
    title.textContent = v.registration || "(brak rejestracji)";
    card.appendChild(title);

    const details = [
      ["Model", v.model],
      ["Rok", v.rok],
      ["VIN", v.vin],
      ["Pojemność", v.engineCap],
      ["Przebieg", v.przebieg],
      ["Opony", v.opony],
      ["Silnik", v.silnik],
      ["Koszt", v.koszt],
    ];

    details.forEach(([label, value]) => {
      const p = document.createElement("p");
      const strong = document.createElement("b");
      strong.textContent = label + ": ";
      p.appendChild(strong);
      p.appendChild(document.createTextNode(value || "-"));
      card.appendChild(p);
    });

    const ownerInfo = usersMap[v.user_id]
      ? `${usersMap[v.user_id].login} (${usersMap[v.user_id].email})`
      : "";
    if (ownerInfo) {
      const p = document.createElement("p");
      const strong = document.createElement("b");
      strong.textContent = "Właściciel: ";
      p.appendChild(strong);
      p.appendChild(document.createTextNode(ownerInfo));
      card.appendChild(p);
    }

    vehicleList.appendChild(card);
  });
}
