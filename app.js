
"use strict";

/* ==========================================
   NGALI APP CONTROL — VERSION AMÉLIORÉE
   Supabase + Projets + Domaines + NGALI AI
   ========================================== */

const STORAGE_KEY = "ngali_app_data_v1";
const PUBLIC_KEY_STORAGE = "ngali_supabase_public_key";
const PREFS_KEY = "ngali_preferences_v1";

const SUPABASE_URL = "https://eryorxgwtrizyrwceyod.supabase.co";
const AI_FUNCTION_NAME = "ngali-ai";

const pageNames = {
  dashboard: "Accueil",
  ai: "Ngali AI",
  projects: "Projets",
  domains: "Domaines",
  settings: "Paramètres"
};

let appData = loadData();
let toastTimer = null;
let supabaseClient = null;
let currentUser = null;
let cloudReady = false;
let authListenerRegistered = false;
let aiBusy = false;

/* ==========================================
   PRÉFÉRENCES
   ========================================== */

function getPreferences() {
  const defaults = {
    aiStyle: "professionnel",
    aiProjectContext: true,
    recommendations: true,
    taskReminders: true,
    language: "fr"
  };

  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || "{}");
    return { ...defaults, ...saved };
  } catch {
    return defaults;
  }
}

let ngaliPreferences = getPreferences();

function savePreferences() {
  localStorage.setItem(PREFS_KEY, JSON.stringify(ngaliPreferences));
}

/* ==========================================
   IDENTIFIANTS ET DONNÉES
   ========================================== */

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 3 | 8)).toString(16);
  });
}

function createDefaultData() {
  return {
    projects: [
      {
        id: makeId(),
        name: "Lancement de Ngali AI",
        description: "Développement du système intelligent.",
        status: "En cours",
        domainId: "",
        tasks: []
      },
      {
        id: makeId(),
        name: "Développement Mobile",
        description: "Création de l'application mobile Ngali.",
        status: "À surveiller",
        domainId: "",
        tasks: []
      },
      {
        id: makeId(),
        name: "Expansion Internationale",
        description: "Préparation du développement international.",
        status: "En retard",
        domainId: "",
        tasks: []
      }
    ],
    domains: [
      { id: makeId(), name: "Travail", description: "Organisation du travail." },
      { id: makeId(), name: "Entreprise", description: "Activités de l’entreprise." },
      { id: makeId(), name: "Projets", description: "Tous les projets." },
      { id: makeId(), name: "Finances", description: "Suivi financier." },
      { id: makeId(), name: "Études", description: "Études et apprentissage." },
      { id: makeId(), name: "Personnel", description: "Organisation personnelle." }
    ],
    settings: {
      darkMode: true,
      notifications: true,
      userName: "Alex Ngali"
    }
  };
}

function normalizeData(data) {
  const defaults = createDefaultData();

  if (!data || typeof data !== "object") return defaults;

  return {
    projects: Array.isArray(data.projects)
      ? data.projects.map(project => ({
          id: project.id || makeId(),
          name: String(project.name || "Projet sans nom"),
          description: String(project.description || ""),
          status: String(project.status || "Idée"),
          domainId: String(project.domainId || ""),
          tasks: Array.isArray(project.tasks)
            ? project.tasks.map(task => ({
                id: task.id || makeId(),
                title: String(task.title || "Tâche sans titre"),
                completed: Boolean(task.completed)
              }))
            : []
        }))
      : defaults.projects,

    domains: Array.isArray(data.domains)
      ? data.domains.map(domain => ({
          id: domain.id || makeId(),
          name: String(domain.name || "Domaine sans nom"),
          description: String(domain.description || "")
        }))
      : defaults.domains,

    settings: {
      darkMode: data.settings?.darkMode !== false,
      notifications: data.settings?.notifications !== false,
      userName: String(data.settings?.userName || "Utilisateur")
    }
  };
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeData(JSON.parse(saved));
  } catch (error) {
    console.error("Erreur de lecture :", error);
  }

  return createDefaultData();
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    updateDashboard();

    if (cloudReady && currentUser) {
      syncAllToCloud();
    }

    return true;
  } catch (error) {
    console.error("Erreur de sauvegarde :", error);
    showToast("Impossible de sauvegarder les données.");
    return false;
  }
}

/* ==========================================
   CONFIGURATION SUPABASE
   ========================================== */

function initializeSupabase(publicKey) {
  if (!window.supabase || !window.supabase.createClient) {
    showToast("La bibliothèque Supabase n'est pas chargée.");
    return false;
  }

  try {
    supabaseClient = window.supabase.createClient(
      SUPABASE_URL,
      publicKey
    );

    return true;
  } catch (error) {
    console.error(error);
    showToast("Configuration Supabase incorrecte.");
    return false;
  }
}

/* ==========================================
   ÉCRAN DE CONNEXION
   ========================================== */

function showAuthScreen(message = "") {
  document.getElementById("ngaliAuthScreen")?.remove();

  const screen = document.createElement("div");
  screen.id = "ngaliAuthScreen";

  screen.style.cssText = `
    position:fixed;inset:0;z-index:99999;
    background:#0b1020;display:flex;
    align-items:center;justify-content:center;
    padding:20px;overflow:auto;
    font-family:Inter,Arial,sans-serif;color:white;
  `;

  const savedKey = localStorage.getItem(PUBLIC_KEY_STORAGE) || "";
  const configured = Boolean(savedKey);

  screen.innerHTML = `
    <div style="
      width:100%;max-width:430px;background:#151d32;
      border:1px solid #293650;border-radius:22px;
      padding:30px;box-shadow:0 20px 70px #0008;
    ">
      <div style="text-align:center;margin-bottom:25px">
        <div style="
          width:65px;height:65px;margin:auto auto 15px;
          display:flex;align-items:center;justify-content:center;
          border-radius:18px;background:#2878f0;font-size:30px;
        ">N</div>
        <h1 style="margin:0;font-size:27px">NGALI</h1>
        <p style="color:#9baac4;margin-top:7px">
          Tout gérer. Tout optimiser.
        </p>
      </div>

      <div id="authConfiguration" style="${configured ? "display:none" : ""}">
        <h2 style="font-size:19px">Configuration</h2>
        <p style="color:#aab5c9;font-size:13px;line-height:1.6">
          Colle ta clé publique Supabase. Elle commence par
          <strong>sb_publishable_</strong>. N'utilise jamais une clé secrète ici.
        </p>

        <input id="supabasePublicKey" type="password"
          placeholder="sb_publishable_..." autocomplete="off"
          style="${authInputStyle()}">

        <button id="saveSupabaseKey" type="button"
          style="${authButtonStyle()}">
          Enregistrer la configuration
        </button>
      </div>

      <div id="authForms" style="${configured ? "" : "display:none"}">
        <div style="display:flex;gap:8px;margin-bottom:20px">
          <button id="showLogin" type="button"
            style="${authTabStyle(true)}">Connexion</button>
          <button id="showRegister" type="button"
            style="${authTabStyle(false)}">Créer un compte</button>
        </div>

        <form id="ngaliLoginForm">
          <h2 style="font-size:20px;margin-bottom:18px">Bienvenue !</h2>
          <label style="${authLabelStyle()}">Adresse e-mail</label>
          <input name="email" type="email" required
            placeholder="exemple@email.com" autocomplete="email"
            style="${authInputStyle()}">

          <label style="${authLabelStyle()}">Mot de passe</label>
          <input name="password" type="password" required minlength="6"
            placeholder="Ton mot de passe" autocomplete="current-password"
            style="${authInputStyle()}">

          <button type="submit" style="${authButtonStyle()}">Se connecter</button>
        </form>

        <form id="ngaliRegisterForm" style="display:none">
          <h2 style="font-size:20px;margin-bottom:18px">Créer ton compte</h2>
          <label style="${authLabelStyle()}">Nom</label>
          <input name="name" required maxlength="80"
            placeholder="Ton nom" style="${authInputStyle()}">

          <label style="${authLabelStyle()}">Adresse e-mail</label>
          <input name="email" type="email" required
            placeholder="exemple@email.com" autocomplete="email"
            style="${authInputStyle()}">

          <label style="${authLabelStyle()}">Mot de passe</label>
          <input name="password" type="password" required minlength="6"
            placeholder="6 caractères minimum" autocomplete="new-password"
            style="${authInputStyle()}">

          <button type="submit" style="${authButtonStyle()}">Créer mon compte</button>
        </form>

        <button id="changeSupabaseKey" type="button"
          style="background:none;border:0;color:#9baac4;margin-top:15px;cursor:pointer">
          Modifier la configuration
        </button>
      </div>

      <p id="authMessage" style="
        color:#aab5c9;font-size:13px;line-height:1.5;
        margin-top:18px;text-align:center
      ">${escapeHTML(message)}</p>
    </div>
  `;

  document.body.appendChild(screen);

  const config = screen.querySelector("#authConfiguration");
  const forms = screen.querySelector("#authForms");
  const messageBox = screen.querySelector("#authMessage");

  screen.querySelector("#saveSupabaseKey").addEventListener("click", () => {
    const key = screen.querySelector("#supabasePublicKey").value.trim();

    if (!key.startsWith("sb_publishable_")) {
      messageBox.textContent = "La clé doit commencer par sb_publishable_.";
      return;
    }

    localStorage.setItem(PUBLIC_KEY_STORAGE, key);

    if (!initializeSupabase(key)) return;

    config.style.display = "none";
    forms.style.display = "block";
    messageBox.textContent = "Configuration enregistrée.";
  });

  screen.querySelector("#changeSupabaseKey").addEventListener("click", () => {
    config.style.display = "block";
    forms.style.display = "none";
    screen.querySelector("#supabasePublicKey").value = "";
  });

  screen.querySelector("#showLogin").addEventListener("click", () => {
    screen.querySelector("#ngaliLoginForm").style.display = "block";
    screen.querySelector("#ngaliRegisterForm").style.display = "none";
    screen.querySelector("#showLogin").style.background = "#2878f0";
    screen.querySelector("#showRegister").style.background = "#26334c";
  });

  screen.querySelector("#showRegister").addEventListener("click", () => {
    screen.querySelector("#ngaliLoginForm").style.display = "none";
    screen.querySelector("#ngaliRegisterForm").style.display = "block";
    screen.querySelector("#showRegister").style.background = "#2878f0";
    screen.querySelector("#showLogin").style.background = "#26334c";
  });

  screen.querySelector("#ngaliLoginForm").addEventListener("submit", async event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    messageBox.textContent = "Connexion en cours...";

    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) messageBox.textContent = error.message;
  });

  screen.querySelector("#ngaliRegisterForm").addEventListener("submit", async event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));

    messageBox.textContent = "Création du compte...";

    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: name } }
    });

    if (error) {
      messageBox.textContent = error.message;
      return;
    }

    messageBox.textContent = data.session
      ? "Compte créé. Connexion en cours..."
      : "Compte créé ! Consulte ta boîte e-mail pour confirmer ton adresse.";
  });

  if (configured) initializeSupabase(savedKey);
}

function authInputStyle() {
  return `
    width:100%;box-sizing:border-box;padding:13px 14px;
    margin:7px 0 16px;border-radius:10px;
    border:1px solid #35445f;background:#0d1527;
    color:white;font-size:14px;outline:none;
  `;
}

function authButtonStyle() {
  return `
    width:100%;padding:14px;border:0;border-radius:10px;
    background:#2878f0;color:white;font-weight:700;
    cursor:pointer;font-size:15px;margin-top:8px;
  `;
}

function authLabelStyle() {
  return "display:block;font-size:13px;color:#c3cee0;";
}

function authTabStyle(active) {
  return `
    flex:1;padding:11px;border:0;border-radius:9px;
    background:${active ? "#2878f0" : "#26334c"};
    color:white;cursor:pointer;font-weight:600;
  `;
}

/* ==========================================
   CHARGEMENT DES DONNÉES EN LIGNE
   ========================================== */

async function loadCloudData() {
  if (!currentUser || !supabaseClient) return;

  const userId = currentUser.id;

  const { data: projects, error: projectError } = await supabaseClient
    .from("ngali_projects")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (projectError) {
    console.error(projectError);
    showToast("Impossible de charger les projets en ligne.");
    return;
  }

  const { data: tasks, error: taskError } = await supabaseClient
    .from("ngali_tasks")
    .select("*")
    .eq("user_id", userId);

  if (taskError) {
    console.error(taskError);
    showToast("Impossible de charger les tâches en ligne.");
    return;
  }

  const cloudProjects = (projects || []).map(row => {
    const localProject = appData.projects.find(project => project.id === row.id);

    return {
      id: row.id,
      name: row.name,
      description: row.description || "",
      status: row.status || "Idée",
      domainId: localProject?.domainId || "",
      tasks: (tasks || [])
        .filter(task => task.project_id === row.id)
        .map(task => ({
          id: task.id,
          title: task.title,
          completed: Boolean(task.completed)
        }))
    };
  });

  if (cloudProjects.length === 0 && appData.projects.length > 0) {
    const shouldImport = confirm(
      "Ton compte en ligne ne contient aucun projet.\n\n" +
      "Veux-tu importer les projets actuellement enregistrés sur cet appareil ?"
    );

    if (shouldImport) {
      await syncAllToCloud();
    } else {
      appData.projects = [];
    }
  } else {
    appData.projects = cloudProjects;
  }

  appData.settings.userName =
    currentUser.user_metadata?.full_name ||
    currentUser.email?.split("@")[0] ||
    "Utilisateur";

  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  cloudReady = true;

  renderProjects();
  renderDomains();
  updateDashboard();

  document.getElementById("ngaliAuthScreen")?.remove();
  showToast("Tes données en ligne sont chargées.");
}

/* ==========================================
   SYNCHRONISATION SUPABASE
   ========================================== */

async function syncAllToCloud() {
  if (!currentUser || !supabaseClient) return;

  const userId = currentUser.id;

  for (const project of appData.projects) {
    const { error: projectError } = await supabaseClient
      .from("ngali_projects")
      .upsert({
        id: project.id,
        user_id: userId,
        name: project.name,
        description: project.description || "",
        status: project.status || "Idée",
        category: "Application"
      });

    if (projectError) {
      console.error("Erreur projet :", projectError);
      showToast("Erreur lors de la sauvegarde d'un projet.");
      return;
    }

    for (const task of project.tasks) {
      const { error: taskError } = await supabaseClient
        .from("ngali_tasks")
        .upsert({
          id: task.id,
          project_id: project.id,
          user_id: userId,
          title: task.title,
          completed: Boolean(task.completed)
        });

      if (taskError) {
        console.error("Erreur tâche :", taskError);
        showToast("Erreur lors de la sauvegarde d'une tâche.");
        return;
      }
    }
  }

  cloudReady = true;
}

async function deleteCloudProject(projectId) {
  if (!currentUser || !supabaseClient) return;

  const { error: taskError } = await supabaseClient
    .from("ngali_tasks")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", currentUser.id);

  if (taskError) {
    console.error(taskError);
    showToast("Impossible de supprimer les tâches en ligne.");
    return;
  }

  const { error } = await supabaseClient
    .from("ngali_projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", currentUser.id);

  if (error) {
    console.error(error);
    showToast("La suppression en ligne a échoué.");
  }
}

async function deleteCloudTask(taskId) {
  if (!currentUser || !supabaseClient) return;

  const { error } = await supabaseClient
    .from("ngali_tasks")
    .delete()
    .eq("id", taskId)
    .eq("user_id", currentUser.id);

  if (error) {
    console.error(error);
    showToast("La suppression de la tâche en ligne a échoué.");
  }
}

/* ==========================================
   PROFIL ET DÉCONNEXION
   ========================================== */

async function logoutNgali() {
  if (!supabaseClient) return;

  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast("Impossible de se déconnecter.");
    return;
  }

  currentUser = null;
  cloudReady = false;
  showAuthScreen("Tu es déconnecté de NGALI.");
}

function openProfile() {
  showDialog(
    "Mon profil",
    `<p><strong>Compte :</strong> ${escapeHTML(currentUser?.email || "Non connecté")}</p>
     <form id="profileForm">
       <label>Nom affiché</label>
       <input name="userName" value="${escapeHTML(appData.settings.userName)}" required>
       <button class="primary-button" type="submit">Enregistrer</button>
     </form>
     <hr>
     <button class="secondary-button" id="logoutNgali" type="button">
       Se déconnecter
     </button>`
  );

  document.getElementById("profileForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const userName = String(form.get("userName") || "").trim();

    if (!userName) return;

    appData.settings.userName = userName;
    saveData();

    if (supabaseClient && currentUser) {
      const { error } = await supabaseClient.auth.updateUser({
        data: { full_name: userName }
      });

      if (error) console.error("Mise à jour du profil :", error);
    }

    document.getElementById("ngaliDialog")?.remove();
    showToast("Profil enregistré.");
  });

  document.getElementById("logoutNgali")?.addEventListener("click", () => {
    document.getElementById("ngaliDialog")?.remove();
    logoutNgali();
  });
}

/* ==========================================
   NAVIGATION
   ========================================== */

function changePage(pageName) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle("active-page", page.id === pageName);
  });

  document.querySelectorAll(".nav-item").forEach(item => {
    item.classList.toggle("active", item.dataset.page === pageName);
  });

  const title = document.getElementById("currentPageTitle");
  if (title) title.textContent = pageNames[pageName] || "Ngali";

  closeSidebar();

  if (pageName === "projects") renderProjects();
  if (pageName === "domains") renderDomains();
  if (pageName === "dashboard") updateDashboard();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setupNavigation() {
  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => changePage(button.dataset.page));
  });
}

function toggleSidebar() {
  document.querySelector(".sidebar")?.classList.toggle("open");
}

function closeSidebar() {
  document.querySelector(".sidebar")?.classList.remove("open");
}

/* ==========================================
   MESSAGES ET FENÊTRES
   ========================================== */

function showToast(message) {
  const toast = document.getElementById("toast");
  const text = document.getElementById("toastText");

  if (!toast || !text) {
    console.log(message);
    return;
  }

  text.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}


function showDialog(title, bodyHTML) {
  // Retenir la page depuis laquelle on ouvre le contenu
  const activePage = document.querySelector(".page.active-page");
  const returnPage = activePage?.id || "dashboard";

  // Supprimer une ancienne page de détail
  document.getElementById("ngali-detail-page")?.remove();

  // Masquer les pages principales
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active-page");
  });

  // Créer une vraie page de contenu
  const page = document.createElement("section");
  page.id = "ngali-detail-page";
  page.className = "page active-page settings-workspace";

  page.innerHTML = `
    <div class="page-heading ngali-detail-heading">
      <div>
        <button type="button" class="secondary-button" id="ngaliBackPage">
          ← Retour
        </button>

        <h1>${escapeHTML(title)}</h1>
        <p>Gère et organise ton espace NGALI.</p>
      </div>
    </div>

    <div class="ngali-detail-content"></div>
  `;

  const main = document.querySelector(".main");

  if (!main) {
    showToast("Impossible d'afficher cette page.");
    return null;
  }

  main.appendChild(page);

  const body = page.querySelector(".ngali-detail-content");
  body.innerHTML = bodyHTML;

  // Retour à la page précédente
  page.querySelector("#ngaliBackPage").addEventListener("click", () => {
    page.remove();
    changePage(returnPage);
  });

  // Actualiser le titre supérieur
  const currentTitle = document.getElementById("currentPageTitle");

  if (currentTitle) {
    currentTitle.textContent = title;
  }

  closeSidebar();
  window.scrollTo({ top: 0, behavior: "smooth" });

  return {
    overlay: page,
    body: body
  };
}


function showNotifications() {
  showDialog(
    "Notifications",
    `<p>${appData.settings.notifications ? "Les notifications dans Ngali sont activées." : "Les notifications dans Ngali sont désactivées."}</p>
     <p class="settings-muted">Ce réglage mémorise ta préférence dans l’application. Les notifications push du navigateur ne sont pas encore configurées.</p>
     <button class="primary-button" id="toggleNotifications" type="button">
       ${appData.settings.notifications ? "Désactiver" : "Activer"}
     </button>`
  );

  document.getElementById("toggleNotifications")?.addEventListener("click", () => {
    appData.settings.notifications = !appData.settings.notifications;
    saveData();
    document.getElementById("ngaliDialog")?.remove();
    showNotifications();
  });
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove("active");
}

function openModal(id) {
  document.getElementById(id)?.classList.add("active");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    document.getElementById("ngaliDialog")?.remove();

    document.querySelectorAll(".modal.active").forEach(modal => {
      modal.classList.remove("active");
    });
  }
});

/* ==========================================
   OUTILS
   ========================================== */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function getProjectProgress(project) {
  const tasks = Array.isArray(project.tasks) ? project.tasks : [];
  if (!tasks.length) return 0;

  const done = tasks.filter(task => task.completed).length;
  return Math.round((done / tasks.length) * 100);
}

/* ==========================================
   PROJETS
   ========================================== */

function createProject(projectId = null) {
  const project = appData.projects.find(item => item.id === projectId);
  const isEditing = Boolean(project);

  const dialog = showDialog(
    isEditing ? "Modifier le projet" : "Nouveau projet",
    `<form id="projectForm">
      <label>Nom du projet</label>
      <input name="name" required maxlength="100"
        value="${escapeHTML(project?.name || "")}"
        placeholder="Ex. : Mon application">

      <label>Description</label>
      <textarea name="description" rows="3">${escapeHTML(project?.description || "")}</textarea>

      <label>Statut</label>
      <select name="status">
        ${["Idée", "En cours", "À surveiller", "En retard", "Terminé"].map(status =>
          `<option value="${status}" ${project?.status === status ? "selected" : ""}>${status}</option>`
        ).join("")}
      </select>

      <label>Domaine</label>
      <select name="domainId">
        <option value="">Aucun domaine</option>
        ${appData.domains.map(domain =>
          `<option value="${escapeHTML(domain.id)}" ${project?.domainId === domain.id ? "selected" : ""}>
            ${escapeHTML(domain.name)}
          </option>`
        ).join("")}
      </select>

      <button class="primary-button" type="submit">
        ${isEditing ? "Enregistrer" : "Créer le projet"}
      </button>
    </form>`
  );

  dialog.body.querySelector("#projectForm").addEventListener("submit", event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const values = {
      name: String(form.get("name") || "").trim(),
      description: String(form.get("description") || "").trim(),
      status: String(form.get("status") || "Idée"),
      domainId: String(form.get("domainId") || "")
    };

    if (!values.name) return;

    if (project) {
      Object.assign(project, values);
    } else {
      appData.projects.unshift({
        id: makeId(),
        ...values,
        tasks: []
      });
    }

    saveData();
    renderProjects();
    renderDomains();
    dialog.overlay.remove();

    showToast(isEditing ? "Projet modifié." : "Projet créé.");
  });
}

function deleteProject(projectId) {
  const project = appData.projects.find(item => item.id === projectId);
  if (!project) return;

  if (!confirm(`Supprimer le projet « ${project.name} » ?`)) return;

  appData.projects = appData.projects.filter(item => item.id !== projectId);

  deleteCloudProject(projectId);
  saveData();
  renderProjects();
  renderDomains();

  showToast("Projet supprimé.");
}

function openProject(projectId) {
  const project = appData.projects.find(item => item.id === projectId);
  if (!project) return;

  const tasksHTML = project.tasks.length
    ? project.tasks.map(task => `
        <label class="ngali-task-row">
          <input type="checkbox" data-task="${escapeHTML(task.id)}" ${task.completed ? "checked" : ""}>
          <span style="${task.completed ? "text-decoration:line-through;opacity:.65" : ""}">
            ${escapeHTML(task.title)}
          </span>
          <button type="button" data-delete-task="${escapeHTML(task.id)}">×</button>
        </label>`).join("")
    : "<p>Aucune tâche pour le moment.</p>";

  const dialog = showDialog(
    project.name,
    `<p>${escapeHTML(project.description || "Aucune description.")}</p>
     <p><strong>Statut :</strong> ${escapeHTML(project.status)}</p>
     <p><strong>Progression :</strong> ${getProjectProgress(project)}%</p>
     <h3>Tâches</h3>
     <div>${tasksHTML}</div>
     <form id="newTaskForm">
       <label>Nouvelle tâche</label>
       <input name="taskTitle" required maxlength="160" placeholder="Nouvelle tâche">
       <button class="primary-button" type="submit">Ajouter la tâche</button>
     </form>
     <button class="secondary-button" id="editThisProject" type="button">Modifier le projet</button>`
  );

  dialog.body.querySelectorAll("[data-task]").forEach(input => {
    input.addEventListener("change", () => {
      const task = project.tasks.find(item => item.id === input.dataset.task);
      if (!task) return;

      task.completed = input.checked;
      saveData();
      dialog.overlay.remove();
      openProject(projectId);
      renderProjects();
    });
  });

  dialog.body.querySelectorAll("[data-delete-task]").forEach(button => {
    button.addEventListener("click", () => {
      const taskId = button.dataset.deleteTask;
      project.tasks = project.tasks.filter(task => task.id !== taskId);

      deleteCloudTask(taskId);
      saveData();

      dialog.overlay.remove();
      openProject(projectId);
      renderProjects();
    });
  });

  dialog.body.querySelector("#newTaskForm").addEventListener("submit", event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const title = String(form.get("taskTitle") || "").trim();
    if (!title) return;

    project.tasks.push({
      id: makeId(),
      title,
      completed: false
    });

    saveData();
    dialog.overlay.remove();
    openProject(projectId);
    renderProjects();

    showToast("Tâche ajoutée.");
  });

  dialog.body.querySelector("#editThisProject").addEventListener("click", () => {
    dialog.overlay.remove();
    createProject(projectId);
  });
}

function renderProjects() {
  const list = document.querySelector(".project-list");
  if (!list) return;

  list.innerHTML = "";

  if (!appData.projects.length) {
    list.innerHTML = `<p class="empty-state">Aucun projet. Clique sur « Nouveau projet » pour commencer.</p>`;
    return;
  }

  appData.projects.forEach(project => {
    const progress = getProjectProgress(project);
    const completed = project.tasks.filter(task => task.completed).length;

    const card = document.createElement("article");
    card.className = "large-project";

    card.innerHTML = `
      <div class="large-project-icon">📁</div>
      <div class="large-project-content">
        <div class="large-project-title">
          <div>
            <h3>${escapeHTML(project.name)}</h3>
            <p>${escapeHTML(project.description || "Aucune description")}</p>
          </div>
          <span class="badge">${escapeHTML(project.status)}</span>
        </div>

        <div class="progress-row">
          <span>${completed} / ${project.tasks.length} tâches terminées</span>
          <strong>${progress}%</strong>
        </div>

        <div class="progress">
          <div style="width:${progress}%"></div>
        </div>

        <div class="ngali-card-actions">
          <button type="button" data-open>Ouvrir</button>
          <button type="button" data-edit>Modifier</button>
          <button type="button" data-delete>Supprimer</button>
        </div>
      </div>`;

    card.querySelector("[data-open]").addEventListener("click", () => openProject(project.id));
    card.querySelector("[data-edit]").addEventListener("click", () => createProject(project.id));
    card.querySelector("[data-delete]").addEventListener("click", () => deleteProject(project.id));

    list.appendChild(card);
  });
}

/* ==========================================
   DOMAINES
   ========================================== */

function createDomain(domainId = null) {
  const domain = appData.domains.find(item => item.id === domainId);

  const dialog = showDialog(
    domain ? "Modifier le domaine" : "Nouveau domaine",
    `<form id="domainForm">
      <label>Nom du domaine</label>
      <input name="name" required maxlength="100" value="${escapeHTML(domain?.name || "")}">
      <label>Description</label>
      <textarea name="description" rows="3">${escapeHTML(domain?.description || "")}</textarea>
      <button class="primary-button" type="submit">${domain ? "Enregistrer" : "Créer le domaine"}</button>
    </form>`
  );

  dialog.body.querySelector("#domainForm").addEventListener("submit", event => {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const description = String(form.get("description") || "").trim();

    if (!name) return;

    if (domain) {
      domain.name = name;
      domain.description = description;
    } else {
      appData.domains.push({ id: makeId(), name, description });
    }

    saveData();
    renderDomains();
    dialog.overlay.remove();
    showToast(domain ? "Domaine modifié." : "Domaine créé.");
  });
}

function openDomain(domainId) {
  const domain = appData.domains.find(item => item.id === domainId);
  if (!domain) return;

  const linkedProjects = appData.projects.filter(project => project.domainId === domainId);

  const linkedHTML = linkedProjects.length
    ? linkedProjects.map(project => `
        <p><button type="button" data-project="${escapeHTML(project.id)}">
          ${escapeHTML(project.name)} — Ouvrir
        </button></p>`).join("")
    : "<p>Aucun projet lié à ce domaine.</p>";

  const dialog = showDialog(
    domain.name,
    `<p>${escapeHTML(domain.description || "Aucune description.")}</p>
     <h3>Projets liés (${linkedProjects.length})</h3>
     <div>${linkedHTML}</div>
     <button class="primary-button" id="linkProject" type="button">Lier un projet</button>
     <button class="secondary-button" id="editDomain" type="button">Modifier</button>
     <button class="secondary-button" id="deleteDomain" type="button">Supprimer</button>`
  );

  dialog.body.querySelectorAll("[data-project]").forEach(button => {
    button.addEventListener("click", () => {
      dialog.overlay.remove();
      openProject(button.dataset.project);
    });
  });

  dialog.body.querySelector("#linkProject").addEventListener("click", () => {
    if (!appData.projects.length) {
      showToast("Crée d’abord un projet.");
      return;
    }

    const choices = appData.projects.map((project, index) =>
      `${index + 1}. ${project.name}`
    ).join("\n");

    const answer = prompt(`Quel projet lier ?\n${choices}\n\nEntre le numéro :`);
    if (answer === null) return;

    const selected = appData.projects[Number(answer) - 1];

    if (!selected) {
      showToast("Numéro invalide.");
      return;
    }

    selected.domainId = domainId;
    saveData();
    renderDomains();
    dialog.overlay.remove();
    openDomain(domainId);
  });

  dialog.body.querySelector("#editDomain").addEventListener("click", () => {
    dialog.overlay.remove();
    createDomain(domainId);
  });

  dialog.body.querySelector("#deleteDomain").addEventListener("click", () => {
    if (!confirm(`Supprimer le domaine « ${domain.name} » ?`)) return;

    appData.domains = appData.domains.filter(item => item.id !== domainId);

    appData.projects.forEach(project => {
      if (project.domainId === domainId) project.domainId = "";
    });

    saveData();
    renderDomains();
    renderProjects();
    dialog.overlay.remove();
    showToast("Domaine supprimé.");
  });
}

function renderDomains() {
  const container = document.querySelector(".domains-large");
  if (!container) return;

  container.innerHTML = "";

  if (!appData.domains.length) {
    container.innerHTML = `<p class="empty-state">Aucun domaine enregistré.</p>`;
    return;
  }

  appData.domains.forEach(domain => {
    const count = appData.projects.filter(project => project.domainId === domain.id).length;

    const card = document.createElement("article");
    card.className = "domain-large-card";

    card.innerHTML = `
      <span>▦</span>
      <h3>${escapeHTML(domain.name)}</h3>
      <p>${count} projet(s) lié(s)</p>
      <button type="button">Ouvrir →</button>`;

    card.querySelector("button").addEventListener("click", () => openDomain(domain.id));
    card.addEventListener("dblclick", () => openDomain(domain.id));

    container.appendChild(card);
  });
}

/* ==========================================
   TABLEAU DE BORD
   ========================================== */

function updateDashboard() {
  const stats = document.querySelectorAll(".stat-card");

  const total = appData.projects.length;
  const done = appData.projects.filter(project => project.status === "Terminé").length;
  const watch = appData.projects.filter(project => project.status === "À surveiller").length;
  const late = appData.projects.filter(project => project.status === "En retard").length;

  const values = [total, total - done - watch - late, watch, late];

  stats.forEach((card, index) => {
    const strong = card.querySelector("strong");
    if (strong && values[index] !== undefined) strong.textContent = values[index];
  });

  const welcome = document.querySelector(".welcome h1");
  if (welcome) {
    welcome.innerHTML = `Bonjour, ${escapeHTML(appData.settings.userName)} <span>👋</span>`;
  }

  document.querySelectorAll(".project-card").forEach((card, index) => {
    const project = appData.projects[index];

    if (!project) {
      card.style.display = "none";
      return;
    }

    card.style.display = "";

    const title = card.querySelector("h3");
    const description = card.querySelector("p");

    if (title) title.textContent = project.name;
    if (description) description.textContent = project.description || "Aucune description.";

    card.onclick = () => openProject(project.id);
    card.style.cursor = "pointer";
  });
}

/* ==========================================
   BOUTONS DE CRÉATION
   ========================================== */

function setupCreationButtons() {
  document.querySelectorAll(".page-heading .primary-button").forEach(button => {
    if (button.dataset.ngaliBound === "true") return;
    button.dataset.ngaliBound = "true";

    const label = button.textContent.toLowerCase();

    if (label.includes("nouveau projet")) {
      button.addEventListener("click", () => createProject());
    }

    if (label.includes("nouveau domaine")) {
      button.addEventListener("click", () => createDomain());
    }
  });

  document.querySelectorAll(".text-button").forEach(button => {
    if (button.dataset.ngaliBound === "true") return;
    button.dataset.ngaliBound = "true";

    if (button.textContent.toLowerCase().includes("voir tout")) {
      button.addEventListener("click", () => changePage("projects"));
    }
  });
}

/* ==========================================
   PARAMÈTRES — ESPACE COMPLET
   ========================================== */


function settingsWorkspace(title, content) {
  // Supprimer une ancienne page de détail
  document.getElementById("ngali-detail-page")?.remove();

  // Masquer les pages existantes
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active-page");
  });

  // Créer une vraie page dans l'espace principal
  const page = document.createElement("section");
  page.id = "ngali-detail-page";
  page.className = "page active-page settings-workspace";

  page.innerHTML = `
    <div class="page-heading ngali-detail-heading">
      <div>
        <button type="button" class="secondary-button" id="ngaliBackSettings">
          ← Retour aux paramètres
        </button>
        <h1>${escapeHTML(title)}</h1>
        <p>Personnalise et gère ton espace NGALI.</p>
      </div>
    </div>

    <div class="ngali-detail-content"></div>
  `;

  const main = document.querySelector(".main");

  if (!main) {
    showToast("Impossible d'afficher cette page.");
    return null;
  }

  main.appendChild(page);

  const body = page.querySelector(".ngali-detail-content");
  body.innerHTML = content;

  // Bouton de retour
  page.querySelector("#ngaliBackSettings").addEventListener("click", () => {
    page.remove();
    changePage("settings");
  });

  // Mettre à jour le titre supérieur
  const currentTitle = document.getElementById("currentPageTitle");
  if (currentTitle) currentTitle.textContent = title;

  closeSidebar();

  window.scrollTo({ top: 0, behavior: "smooth" });

  return {
    overlay: page,
    body: body
  };
}


function setupSettings() {
  document.querySelectorAll(".setting-card").forEach(card => {
    if (card.dataset.ngaliBound === "true") return;
    card.dataset.ngaliBound = "true";

    card.addEventListener("click", () => {
      const title = card.querySelector("strong")?.textContent.trim() || "";
      openSettingSection(title);
    });
  });

  document.querySelectorAll(".settings-section-title a").forEach(link => {
    if (link.dataset.ngaliBound === "true") return;
    link.dataset.ngaliBound = "true";

    link.addEventListener("click", event => {
      event.preventDefault();
      link.closest(".settings-section")?.querySelector(".setting-card")?.click();
    });
  });

  const search = document.getElementById("settingsSearch");
  if (search && search.dataset.ngaliBound !== "true") {
    search.dataset.ngaliBound = "true";
    search.addEventListener("input", searchSettings);
  }
}

function openSettingSection(title) {
  const actions = {
    "Mon compte": openProfile,
    "Sécurité & confidentialité": openSecuritySettings,
    "Mes appareils": openDeviceSettings,
    "Sauvegarde": openBackupSettings,
    "Ngali AI": openAISettings,
    "Apparence": openAppearanceSettings,
    "Notifications": showNotifications,
    "Recommandations": openRecommendationSettings,
    "Mes domaines": () => changePage("domains"),
    "Projets": () => changePage("projects"),
    "Automatisations": openAutomationSettings,
    "Connexions": openConnectionSettings,
    "Équipe & accès": openTeamSettings,
    "Données & stockage": openBackupSettings,
    "Analyses & rapports": openAnalyticsSettings,
    "Exportation": exportData,
    "Abonnement": openSubscriptionSettings,
    "Facturation": openBillingSettings,
    "Aide & assistance": openHelpSettings,
    "À propos de Ngali": openAboutSettings
  };

  if (actions[title]) {
    actions[title]();
  } else {
    showToast("Cette rubrique n'est pas reconnue.");
  }
}

function searchSettings() {
  const input = document.getElementById("settingsSearch");
  if (!input) return;

  const query = input.value.toLowerCase().trim();

  document.querySelectorAll(".setting-card").forEach(card => {
    card.style.display = card.textContent.toLowerCase().includes(query) ? "" : "none";
  });
}

function openAppearanceSettings() {
  settingsWorkspace(
    "Apparence",
    `<p>Personnalise l'apparence de ton espace NGALI.</p>
     <label class="settings-option">
       <input type="checkbox" id="darkModeSetting" ${appData.settings.darkMode ? "checked" : ""}>
       <span>Activer le thème sombre</span>
     </label>
     <p class="settings-muted">Le changement est appliqué immédiatement et enregistré sur cet appareil.</p>`
  );

  document.getElementById("darkModeSetting").addEventListener("change", event => {
    appData.settings.darkMode = event.target.checked;
    document.body.classList.toggle("light-mode", !event.target.checked);
    saveData();
    showToast(event.target.checked ? "Thème sombre activé." : "Thème clair activé.");
  });
}

function openSecuritySettings() {
  const dialog = settingsWorkspace(
    "Sécurité & confidentialité",
    `<p>Gère la sécurité de ton compte NGALI.</p>
     <form id="securityPasswordForm">
       <label>Nouveau mot de passe</label>
       <input type="password" name="password" minlength="6" required
         placeholder="6 caractères minimum">
       <label>Confirmer le nouveau mot de passe</label>
       <input type="password" name="confirmPassword" minlength="6" required
         placeholder="Confirme le mot de passe">
       <button class="primary-button" type="submit">Mettre à jour le mot de passe</button>
     </form>
     <hr>
     <p><strong>Compte connecté :</strong> ${escapeHTML(currentUser?.email || "Non connecté")}</p>
     <button class="secondary-button" id="resetPasswordEmail" type="button">
       Recevoir un e-mail de réinitialisation
     </button>`
  );

  dialog.body.querySelector("#securityPasswordForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!supabaseClient || !currentUser) {
      showToast("Connecte-toi pour modifier ton mot de passe.");
      return;
    }

    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    const confirmPassword = String(form.get("confirmPassword"));

    if (password !== confirmPassword) {
      showToast("Les deux mots de passe ne correspondent pas.");
      return;
    }

    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    button.textContent = "Mise à jour...";

    const { error } = await supabaseClient.auth.updateUser({ password });

    button.disabled = false;
    button.textContent = "Mettre à jour le mot de passe";

    if (error) {
      showToast("Erreur : " + error.message);
      return;
    }

    event.currentTarget.reset();
    showToast("Mot de passe mis à jour.");
  });

  dialog.body.querySelector("#resetPasswordEmail").addEventListener("click", async () => {
    if (!supabaseClient || !currentUser?.email) {
      showToast("Aucune adresse e-mail connectée.");
      return;
    }

    const { error } = await supabaseClient.auth.resetPasswordForEmail(currentUser.email);

    if (error) {
      showToast("Erreur : " + error.message);
    } else {
      showToast("E-mail de réinitialisation envoyé.");
    }
  });
}

function openDeviceSettings() {
  settingsWorkspace(
    "Mes appareils",
    `<p>Informations sur cette session.</p>
     <div class="settings-info">
       <p><strong>Navigateur :</strong> ${escapeHTML(navigator.userAgent)}</p>
       <p><strong>Langue :</strong> ${escapeHTML(navigator.language || "Inconnue")}</p>
       <p><strong>Connexion :</strong> ${currentUser ? "Connecté" : "Non connecté"}</p>
       <p><strong>Compte :</strong> ${escapeHTML(currentUser?.email || "Aucun compte")}</p>
     </div>
     <p class="settings-muted">Cette page affiche l'appareil utilisé actuellement. La gestion de plusieurs appareils n'est pas encore activée.</p>
     <button class="secondary-button" id="deviceLogout" type="button">Déconnecter cet appareil</button>`
  );

  document.getElementById("deviceLogout").addEventListener("click", logoutNgali);
}

function openBackupSettings() {
  const dialog = settingsWorkspace(
    "Sauvegarde & données",
    `<p>Protège les données enregistrées dans NGALI.</p>
     <div class="settings-info">
       <p><strong>Projets :</strong> ${appData.projects.length}</p>
       <p><strong>Domaines :</strong> ${appData.domains.length}</p>
       <p><strong>Tâches :</strong> ${appData.projects.reduce((sum, project) => sum + project.tasks.length, 0)}</p>
       <p><strong>Stockage :</strong> Local${cloudReady ? " et synchronisation en ligne active" : ""}</p>
     </div>
     <button class="primary-button" id="downloadBackup" type="button">Télécharger une sauvegarde</button>
     <hr>
     <label>Restaurer une sauvegarde JSON</label>
     <input type="file" id="backupFile" accept=".json,application/json">
     <button class="secondary-button" id="restoreBackup" type="button">Restaurer ce fichier</button>
     <p class="settings-muted">La restauration remplace les données locales actuelles. Fais une sauvegarde avant de continuer.</p>`
  );

  dialog.body.querySelector("#downloadBackup").addEventListener("click", exportData);

  dialog.body.querySelector("#restoreBackup").addEventListener("click", async () => {
    const file = dialog.body.querySelector("#backupFile").files[0];

    if (!file) {
      showToast("Choisis d'abord un fichier JSON.");
      return;
    }

    try {
      const parsed = JSON.parse(await file.text());

      if (!parsed || !Array.isArray(parsed.projects) || !Array.isArray(parsed.domains)) {
        showToast("Ce fichier ne ressemble pas à une sauvegarde NGALI.");
        return;
      }

      if (!confirm("Remplacer les données locales actuelles par cette sauvegarde ?")) {
        return;
      }

      appData = normalizeData(parsed);
      saveData();
      renderProjects();
      renderDomains();
      updateDashboard();

      dialog.overlay.remove();
      showToast("Sauvegarde restaurée sur cet appareil.");
    } catch (error) {
      console.error(error);
      showToast("Impossible de lire ce fichier JSON.");
    }
  });
}

function openAISettings() {
  settingsWorkspace(
    "Paramètres de NGALI AI",
    `<p>Configure le comportement de ton assistant intelligent.</p>

     <label>Style de réponse</label>
     <select id="aiStyleSetting">
       <option value="professionnel" ${ngaliPreferences.aiStyle === "professionnel" ? "selected" : ""}>Professionnel</option>
       <option value="simple" ${ngaliPreferences.aiStyle === "simple" ? "selected" : ""}>Simple et facile à comprendre</option>
       <option value="detaille" ${ngaliPreferences.aiStyle === "detaille" ? "selected" : ""}>Détaillé</option>
     </select>

     <label class="settings-option">
       <input type="checkbox" id="aiContextSetting" ${ngaliPreferences.aiProjectContext ? "checked" : ""}>
       <span>Autoriser le contexte des projets NGALI dans les demandes à l'assistant</span>
     </label>

     <button class="primary-button" id="saveAISettings" type="button">Enregistrer les préférences</button>

     <hr>
     <h3>Connexion à l'intelligence artificielle</h3>
     <p>La fonction serveur utilisée est : <code>${AI_FUNCTION_NAME}</code>.</p>
     <p id="aiConnectionStatus" class="settings-muted">Teste la connexion pour vérifier si le service est prêt.</p>
     <button class="secondary-button" id="testAIConnection" type="button">Tester NGALI AI</button>`
  );

  document.getElementById("saveAISettings").addEventListener("click", () => {
    ngaliPreferences.aiStyle = document.getElementById("aiStyleSetting").value;
    ngaliPreferences.aiProjectContext = document.getElementById("aiContextSetting").checked;
    savePreferences();
    showToast("Préférences NGALI AI enregistrées.");
  });

  document.getElementById("testAIConnection").addEventListener("click", async event => {
    const button = event.currentTarget;
    const status = document.getElementById("aiConnectionStatus");

    if (!supabaseClient || !currentUser) {
      status.textContent = "Connecte-toi à ton compte Supabase avant de tester.";
      return;
    }

    button.disabled = true;
    button.textContent = "Test en cours...";
    status.textContent = "Connexion à la fonction NGALI AI...";

    try {
      const { data, error } = await supabaseClient.functions.invoke(
        AI_FUNCTION_NAME,
        {
          body: {
            message: "Présente-toi brièvement comme NGALI AI."
          }
        }
      );

      if (error) throw error;

      const answer = data?.answer || data?.output_text || data?.message;

      if (!answer) {
        throw new Error("La fonction a répondu, mais aucun texte answer n'a été reçu.");
      }

      status.textContent = "Connexion réussie. NGALI AI a répondu : " + answer;
      showToast("Test NGALI AI réussi.");
    } catch (error) {
      console.error("Test NGALI AI :", error);
      status.textContent = "Échec du test : " + (error.message || "Erreur inconnue") +
        ". Vérifie le déploiement de la fonction et ses secrets Supabase.";
    } finally {
      button.disabled = false;
      button.textContent = "Tester NGALI AI";
    }
  });
}

function openRecommendationSettings() {
  settingsWorkspace(
    "Recommandations",
    `<p>Choisis si NGALI peut afficher des conseils d'organisation.</p>
     <label class="settings-option">
       <input type="checkbox" id="recommendationToggle" ${ngaliPreferences.recommendations ? "checked" : ""}>
       <span>Activer les recommandations</span>
     </label>
     <button class="primary-button" id="saveRecommendation" type="button">Enregistrer</button>`
  );

  document.getElementById("saveRecommendation").addEventListener("click", () => {
    ngaliPreferences.recommendations = document.getElementById("recommendationToggle").checked;
    savePreferences();
    showToast("Préférences enregistrées.");
  });
}

function openAutomationSettings() {
  settingsWorkspace(
    "Automatisations",
    `
      <div class="ngali-detail-heading">
        <h2>Automatisations</h2>
        <p>Configure les actions automatiques de ton espace NGALI.</p>
      </div>

      <div class="settings-info">
        <p>
          <strong>Rappels de tâches :</strong>
          ${ngaliPreferences.taskReminders ? "Activés" : "Désactivés"}
        </p>

        <p>
          <strong>Actions automatiques :</strong>
          Non configurées
        </p>
      </div>

      <div class="settings-option">
        <label for="taskReminderToggle">
          <input
            type="checkbox"
            id="taskReminderToggle"
            ${ngaliPreferences.taskReminders ? "checked" : ""}
          >
          Activer les rappels de tâches
        </label>
      </div>

      <div class="settings-actions">
        <button
          class="primary-button"
          id="saveAutomation"
          type="button"
        >
          Enregistrer les paramètres
        </button>

        <button
          class="secondary-button"
          id="automationProjects"
          type="button"
        >
          Voir mes projets
        </button>
      </div>
    `
  );

  const saveButton = document.getElementById("saveAutomation");
  const projectsButton = document.getElementById("automationProjects");

  if (saveButton) {
    saveButton.addEventListener("click", () => {
      const reminderToggle = document.getElementById("taskReminderToggle");

      if (!reminderToggle) return;

      ngaliPreferences.taskReminders = reminderToggle.checked;

      savePreferences();

      showToast("Préférences d'automatisation enregistrées.");
    });
  }

  if (projectsButton) {
    projectsButton.addEventListener("click", () => {
      document.getElementById("ngali-detail-page")?.remove();
      changePage("projects");
    });
  }
}
function openConnectionSettings() {
  settingsWorkspace(
    "Connexions",
    `<p>État des services connectés à NGALI.</p>
     <div class="settings-info">
       <p><strong>Supabase :</strong> ${supabaseClient ? "Bibliothèque chargée" : "Non configuré"}</p>
       <p><strong>Compte :</strong> ${currentUser ? "Connecté" : "Non connecté"}</p>
       <p><strong>Synchronisation :</strong> ${cloudReady ? "Prête" : "En attente"}</p>
       <p><strong>NGALI AI :</strong> Fonction serveur ${AI_FUNCTION_NAME}</p>
     </div>
     <p class="settings-muted">Les connexions à des services externes supplémentaires seront ajoutées séparément.</p>`
  );
}

function openTeamSettings() {
  settingsWorkspace(
    "Équipe & accès",
    `<p>Cette rubrique est prête à accueillir la gestion d'équipe.</p>
     <div class="settings-info">
       <p><strong>Compte actuel :</strong> ${escapeHTML(currentUser?.email || "Non connecté")}</p>
       <p><strong>Gestion des membres :</strong> Pas encore activée</p>
       <p><strong>Invitations :</strong> Pas encore activées</p>
     </div>
     <p class="settings-muted">Aucun membre ne peut être invité pour le moment. Cette fonctionnalité nécessitera une configuration spécifique de la base de données et des autorisations.</p>`
  );
}

function openAnalyticsSettings() {
  const totalTasks = appData.projects.reduce((sum, project) => sum + project.tasks.length, 0);
  const completedTasks = appData.projects.reduce(
    (sum, project) => sum + project.tasks.filter(task => task.completed).length,
    0
  );
  const completedProjects = appData.projects.filter(project => project.status === "Terminé").length;
  const lateProjects = appData.projects.filter(project => project.status === "En retard").length;
  const averageProgress = appData.projects.length
    ? Math.round(appData.projects.reduce((sum, project) => sum + getProjectProgress(project), 0) / appData.projects.length)
    : 0;

  settingsWorkspace(
    "Analyses & rapports",
    `<div class="settings-stats">
       <div><strong>${appData.projects.length}</strong><span>Projets</span></div>
       <div><strong>${completedProjects}</strong><span>Terminés</span></div>
       <div><strong>${lateProjects}</strong><span>En retard</span></div>
       <div><strong>${averageProgress}%</strong><span>Progression moyenne</span></div>
       <div><strong>${totalTasks}</strong><span>Tâches</span></div>
       <div><strong>${completedTasks}</strong><span>Tâches terminées</span></div>
     </div>
     <p class="settings-muted">Ces statistiques sont calculées à partir des données enregistrées dans ton compte.</p>
     <button class="primary-button" id="analyticsExport" type="button">Exporter mes données</button>`
  );

  document.getElementById("analyticsExport").addEventListener("click", exportData);
}

function openSubscriptionSettings() {
  settingsWorkspace(
    "Abonnement",
    `<h3>NGALI — Compte actuel</h3>
     <p>Cette rubrique affichera les informations d'abonnement lorsqu'un système d'abonnement sera intégré.</p>
     <div class="settings-info">
       <p><strong>Compte :</strong> ${escapeHTML(currentUser?.email || "Non connecté")}</p>
       <p><strong>Gestion des abonnements :</strong> Non connectée</p>
     </div>
     <p class="settings-muted">Aucun paiement ou changement d'abonnement n'est effectué depuis cette page.</p>`
  );
}

function openBillingSettings() {
  settingsWorkspace(
    "Facturation",
    `<p>La facturation en ligne n'est pas encore intégrée à NGALI.</p>
     <div class="settings-info">
       <p><strong>Historique de facturation :</strong> Aucun service connecté</p>
       <p><strong>Moyens de paiement :</strong> Non configurés</p>
     </div>
     <p class="settings-muted">Cette page ne collecte aucune information bancaire.</p>`
  );
}

function openHelpSettings() {
  settingsWorkspace(
    "Aide & assistance",
    `<h3>Centre d'aide NGALI</h3>
     <p>Voici quelques actions utiles :</p>
     <ul>
       <li>Crée un projet depuis la page Projets.</li>
       <li>Ajoute des tâches dans la fiche d'un projet.</li>
       <li>Organise tes projets avec les Domaines.</li>
       <li>Utilise NGALI AI pour poser des questions.</li>
       <li>Fais régulièrement une sauvegarde de tes données.</li>
     </ul>
     <p class="settings-muted">Le support en ligne sera ajouté dans une prochaine version.</p>`
  );
}

function openAboutSettings() {
  settingsWorkspace(
    "À propos de NGALI",
    `<div style="text-align:center;padding:12px">
       <div style="font-size:42px;font-weight:800;color:#2878f0">N</div>
       <h3>NGALI APP CONTROL</h3>
       <p>Tout gérer. Tout optimiser.</p>
       <p class="settings-muted">Application de gestion de projets, domaines, tâches et assistant intelligent.</p>
       <p><strong>Version :</strong> 1.0</p>
     </div>`
  );
}

function exportData() {
  const file = new Blob([JSON.stringify(appData, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = "ngali-sauvegarde.json";
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("Sauvegarde téléchargée.");
}

/* ==========================================
   NGALI AI — CONNEXION À SUPABASE
   ========================================== */

function openAI() {
  changePage("ai");
  document.getElementById("aiInput")?.focus();
}

function sendAI(text) {
  changePage("ai");

  const input = document.getElementById("aiInput");
  if (!input) return;

  input.value = text;
  sendMessage();
}

function handleEnter(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

function addMessage(message, type) {
  const container = document.getElementById("chatMessages");
  if (!container) return;

  const wrapper = document.createElement("div");
  wrapper.className = `message ${type === "user" ? "user-message" : "ai-message"}`;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = type === "user"
    ? (appData.settings.userName || "U").charAt(0).toUpperCase()
    : "N";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = message;

  wrapper.append(avatar, bubble);
  container.appendChild(wrapper);
  container.scrollTop = container.scrollHeight;

  return bubble;
}

function buildAIContext() {
  if (!ngaliPreferences.aiProjectContext) return "";

  const projects = appData.projects.map(project => ({
    name: project.name,
    description: project.description,
    status: project.status,
    progress: getProjectProgress(project),
    tasks: project.tasks.map(task => ({
      title: task.title,
      completed: task.completed
    }))
  }));

  const domains = appData.domains.map(domain => ({
    name: domain.name,
    description: domain.description
  }));

  return [
    "Voici les données actuelles de l'application NGALI.",
    "Utilise ces informations pour répondre aux questions sur les projets et les domaines.",
    "Ne prétends pas avoir modifié les données de l'application si aucune action réelle n'a été effectuée.",
    "Projets :",
    JSON.stringify(projects),
    "Domaines :",
    JSON.stringify(domains)
  ].join("\n");
}

async function askNgaliAI(message) {
  if (!supabaseClient || !currentUser) {
    throw new Error("Tu dois être connecté à ton compte NGALI.");
  }

  const context = buildAIContext();

  const requestMessage = [
    "Style de réponse souhaité : " + ngaliPreferences.aiStyle + ".",
    context,
    "Demande de l'utilisateur :",
    message
  ].filter(Boolean).join("\n\n");

  const { data, error } = await supabaseClient.functions.invoke(
    AI_FUNCTION_NAME,
    {
      body: { message: requestMessage }
    }
  );

  if (error) {
    console.error("Erreur fonction NGALI AI :", error);
    throw new Error(
      error.message || "Impossible de contacter le serveur NGALI AI."
    );
  }

  const answer = data?.answer || data?.output_text || data?.message;

  if (!answer || typeof answer !== "string") {
    console.error("Réponse reçue :", data);
    throw new Error("Le serveur n'a pas renvoyé de réponse exploitable.");
  }

  return answer;
}

async function sendMessage() {
  const input = document.getElementById("aiInput");
  if (!input || aiBusy) return;

  const message = input.value.trim();

  if (!message) {
    showToast("Écris d’abord une demande.");
    return;
  }

  if (!supabaseClient || !currentUser) {
    showToast("Connecte-toi pour utiliser NGALI AI.");
    return;
  }

  aiBusy = true;
  addMessage(message, "user");
  input.value = "";

  const loadingBubble = addMessage("NGALI AI prépare une réponse...", "ai");

  try {
    const answer = await askNgaliAI(message);
    if (loadingBubble) loadingBubble.textContent = answer;
  } catch (error) {
    console.error(error);

    if (loadingBubble) {
      loadingBubble.textContent =
        "Je n'ai pas pu obtenir de réponse du serveur IA. " +
        (error.message || "Vérifie la configuration de la fonction Supabase.");
    }
  } finally {
    aiBusy = false;
    input.focus();
  }
}

async function sendModalAI() {
  const input = document.getElementById("modalAIInput");
  const response = document.getElementById("aiResponse");

  if (!input || !response) {
    showToast("La fenêtre Ngali AI n’est pas disponible.");
    return;
  }

  const message = input.value.trim();

  if (!message) {
    showToast("Écris d’abord une demande.");
    return;
  }

  response.textContent = "NGALI AI prépare une réponse...";
  input.disabled = true;

  try {
    response.textContent = await askNgaliAI(message);
    input.value = "";
  } catch (error) {
    console.error(error);
    response.textContent = "Impossible d'obtenir une réponse : " +
      (error.message || "Erreur de connexion.");
  } finally {
    input.disabled = false;
  }
}

function startVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast("La reconnaissance vocale n’est pas disponible dans ce navigateur.");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "fr-FR";

  recognition.onresult = event => {
    const input = document.getElementById("aiInput");
    if (!input) return;

    input.value = event.results[0][0].transcript;
    sendMessage();
  };

  recognition.onerror = () => showToast("Vérifie l’autorisation du microphone.");
  recognition.start();
}

/* ==========================================
   DÉMARRAGE ET AUTHENTIFICATION
   ========================================== */

async function startNgali() {
  setupNavigation();
  setupCreationButtons();
  setupSettings();

  renderProjects();
  renderDomains();
  updateDashboard();

  if (!appData.settings.darkMode) {
    document.body.classList.add("light-mode");
  }

  const publicKey = localStorage.getItem(PUBLIC_KEY_STORAGE);

  if (!publicKey) {
    showAuthScreen("Configure Supabase pour commencer.");
    return;
  }

  if (!initializeSupabase(publicKey)) {
    showAuthScreen("Vérifie ta clé publique Supabase.");
    return;
  }

  if (!authListenerRegistered) {
    authListenerRegistered = true;

    supabaseClient.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        currentUser = session.user;
        await loadCloudData();
      }

      if (event === "SIGNED_OUT") {
        currentUser = null;
        cloudReady = false;
        showAuthScreen("Tu es déconnecté de NGALI.");
      }
    });
  }

  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error(error);
    showAuthScreen("Impossible de vérifier ta session.");
    return;
  }

  currentUser = data.session?.user || null;

  if (currentUser) {
    await loadCloudData();
  } else {
    showAuthScreen("Connecte-toi ou crée ton compte NGALI.");
  }

  console.log("NGALI APP CONTROL est initialisé.");
}

document.addEventListener("DOMContentLoaded", startNgali);
