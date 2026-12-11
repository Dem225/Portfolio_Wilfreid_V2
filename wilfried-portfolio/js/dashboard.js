const DASHBOARD_API_URL =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "http://localhost:8000"
        : "https://wilfreid-portfolio-api.onrender.com";

function getAuthToken() {
    return localStorage.getItem("access_token");
}

function handleUnauthorized(response) {
    if (response.status === 401) {
        localStorage.removeItem("access_token");
        window.location.replace("login.html");
        return true;
    }
    return false;
}

// Récupérer les données de l'API
async function fetchAPI(endpoint) {
    const token = getAuthToken();
    const response = await fetch(`${DASHBOARD_API_URL}${endpoint}`, {
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
    });

    if (handleUnauthorized(response)) {
        return null;
    }

    if (!response.ok) {
        throw new Error(`Erreur API : ${endpoint} (${response.status})`);
    }

    return await response.json();
}

// Charger les statistiques
async function loadDashboard() {
    try {
        const results = await Promise.allSettled([
            fetchAPI("/projects/"),
            fetchAPI("/skills/"),
            fetchAPI("/formations/"),
            fetchAPI("/contact/")
        ]);

        const [projectsResult, skillsResult, formationsResult, messagesResult] = results;
        const projects = projectsResult.status === "fulfilled" && Array.isArray(projectsResult.value) ? projectsResult.value : null;
        const skills = skillsResult.status === "fulfilled" && Array.isArray(skillsResult.value) ? skillsResult.value : null;
        const formations = formationsResult.status === "fulfilled" && Array.isArray(formationsResult.value) ? formationsResult.value : null;
        const messages = messagesResult.status === "fulfilled" && Array.isArray(messagesResult.value) ? messagesResult.value : null;

        // Afficher les statistiques (garder "—" si une source échoue)
        document.getElementById("total-projects").textContent = projects ? projects.length : "—";
        document.getElementById("total-skills").textContent = skills ? skills.length : "—";
        document.getElementById("total-formations").textContent = formations ? formations.length : "—";
        document.getElementById("total-messages").textContent = messages ? messages.length : "—";

        // Compter les messages non lus
        const unreadMessages = messages ? messages.filter(message => !message.is_read) : [];
        document.getElementById("unread-messages").textContent = messages ? unreadMessages.length : "—";

        // Afficher les messages récents
        if (messages) {
            displayRecentMessages(messages);
        } else {
            document.getElementById("recent-messages").innerHTML = `
                <p class="py-6 text-center text-sm text-red-500">
                    Impossible de charger les messages.
                </p>
            `;
        }

        // Afficher les projets récents
        if (projects) {
            displayRecentProjects(projects);
        } else {
            document.getElementById("recent-projects").innerHTML = `
                <p class="py-6 text-center text-sm text-red-500">
                    Impossible de charger les projets.
                </p>
            `;
        }

        const failed = results.filter(r => r.status === "rejected");
        if (failed.length > 0) {
            console.error("Certaines données du dashboard n'ont pas pu être chargées :", failed.map(f => f.reason));
        }

    } catch (error) {
        console.error("Erreur de chargement du dashboard :", error);
    }
}


// Afficher les messages récents
function displayRecentMessages(messages) {
    const container = document.getElementById("recent-messages");

    if (!messages.length) {
        container.innerHTML = `
            <p class="py-6 text-center text-sm text-gray-400">
                Aucun message reçu pour le moment.
            </p>
        `;
        return;
    }

    const recentMessages = [...messages]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 3);

    container.innerHTML = recentMessages.map(message => `
        <div class="border-b border-gray-100 py-3">
            <div class="flex justify-between gap-3">
                <p class="font-semibold text-gray-800">
                    ${escapeHTML(message.name)}
                </p>

                <span class="text-xs ${message.is_read ? "text-gray-400" : "text-green-600"}">
                    ${message.is_read ? "Lu" : "Non lu"}
                </span>
            </div>

            <p class="mt-1 text-sm font-medium text-gray-600">
                ${escapeHTML(message.subject)}
            </p>

            <p class="mt-1 text-xs text-gray-400">
                ${new Date(message.created_at).toLocaleDateString("fr-FR")}
            </p>
        </div>
    `).join("");
}


// Afficher les projets récents
function displayRecentProjects(projects) {
    const container = document.getElementById("recent-projects");

    if (!projects.length) {
        container.innerHTML = `
            <p class="py-6 text-center text-sm text-gray-400">
                Aucun projet enregistré pour le moment.
            </p>
        `;
        return;
    }

    const recentProjects = [...projects].slice(-3).reverse();

    container.innerHTML = recentProjects.map(project => `
        <div class="border-b border-gray-100 py-3">
            <p class="font-semibold text-gray-800">
                ${escapeHTML(project.title)}
            </p>
        </div>
    `).join("");
}


// Éviter l'injection de code HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// Déconnexion
const logoutButton = document.getElementById("logout-btn");

if (logoutButton) {
    logoutButton.addEventListener("click", () => {
        localStorage.removeItem("access_token");
        window.location.href = "login.html";
    });
}


// Lancer le chargement
loadDashboard();
