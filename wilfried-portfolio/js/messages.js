const API_URL =
    window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "http://localhost:8000"
        : "https://wilfreid-portfolio-api.onrender.com";
const MESSAGES_API_URL = `${API_URL}/contact/`;

const messagesContainer = document.getElementById("messages-container");
const messageModal = document.getElementById("message-modal");
const messageDetails = document.getElementById("message-details");

function getToken() {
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

// Sécuriser les textes affichés
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// Afficher un message de statut
function showMessageStatus(message, success = true) {
    const status = document.getElementById("messages-status");
    if (!status) return;

    status.textContent = message;
    status.classList.remove("hidden");
    status.className = success
        ? "mx-6 mt-4 rounded-lg bg-green-100 p-3 text-sm text-green-800"
        : "mx-6 mt-4 rounded-lg bg-red-100 p-3 text-sm text-red-800";
}

function hideMessageStatus() {
    const status = document.getElementById("messages-status");
    if (status) status.classList.add("hidden");
}

// Effectuer une requête vers l'API
async function messageRequest(url, options = {}) {
    const token = getToken();
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {}),
            ...options.headers
        }
    });

    if (handleUnauthorized(response)) {
        return null;
    }

    if (!response.ok) {
        let message = "Une erreur est survenue.";

        try {
            const data = await response.json();
            message = data.detail || message;
        } catch (error) {
            message = response.statusText || message;
        }

        throw new Error(typeof message === "string" ? message : JSON.stringify(message));
    }

    if (response.status === 204) return null;
    return response.json();
}

// Formater la date
function formatMessageDate(date) {
    if (!date) return "Date inconnue";

    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "Date inconnue";

    return parsed.toLocaleString("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

// Mettre à jour les statistiques
function updateMessageStats(messages) {
    const total = messages.length;
    const unread = messages.filter(message => !message.is_read).length;
    const read = messages.filter(message => message.is_read).length;

    const totalEl = document.getElementById("total-messages");
    const unreadEl = document.getElementById("unread-messages");
    const readEl = document.getElementById("read-messages");

    if (totalEl) totalEl.textContent = total;
    if (unreadEl) unreadEl.textContent = unread;
    if (readEl) readEl.textContent = read;
}

// Afficher tous les messages
async function loadMessages() {
    if (!messagesContainer) return;

    try {
        const messages = await messageRequest(MESSAGES_API_URL);
        if (messages === null) return; // 401 redirect handled

        const safeMessages = Array.isArray(messages) ? messages : [];
        updateMessageStats(safeMessages);
        hideMessageStatus();

        if (safeMessages.length === 0) {
            messagesContainer.innerHTML = `
                <div class="p-10 text-center text-gray-500">
                    <span class="material-symbols-outlined text-4xl">inbox</span>
                    <p class="mt-3">Aucun message reçu pour le moment.</p>
                </div>
            `;
            return;
        }

        const sortedMessages = [...safeMessages].sort((a, b) => {
            const dateA = new Date(a.created_at || 0).getTime();
            const dateB = new Date(b.created_at || 0).getTime();
            return dateB - dateA;
        });

        messagesContainer.innerHTML = sortedMessages.map(message => `
            <article class="flex flex-col justify-between gap-4 border-b border-gray-200 p-6 last:border-b-0 md:flex-row">
                <div class="min-w-0 flex-1">
                    <div class="mb-2 flex flex-wrap items-center gap-2">
                        <h4 class="font-bold text-gray-900">
                            ${escapeHTML(message.subject || "(Sans sujet)")}
                        </h4>

                        ${message.is_read
                            ? '<span class="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">Lu</span>'
                            : '<span class="rounded-full bg-black px-3 py-1 text-xs text-white">Non lu</span>'
                        }
                    </div>

                    <p class="text-sm font-medium text-gray-700">${escapeHTML(message.name || "Anonyme")}</p>
                    <p class="mt-1 text-sm text-gray-500">${escapeHTML(message.email || "")}</p>
                    <p class="mt-2 text-sm text-gray-400">${formatMessageDate(message.created_at)}</p>

                    <p class="mt-3 text-sm text-gray-600">
                        ${escapeHTML((message.message || "").length > 150
                            ? (message.message || "").substring(0, 150) + "..."
                            : (message.message || "")
                        )}
                    </p>
                </div>

                <div class="flex h-fit flex-wrap gap-2">
                    <button
                        onclick="readMessage(${message.id})"
                        class="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100">
                        Lire
                    </button>

                    ${!message.is_read
                        ? `<button
                            onclick="markMessageAsRead(${message.id})"
                            class="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100">
                            Marquer comme lu
                        </button>`
                        : ""
                    }

                    <button
                        onclick="deleteMessage(${message.id})"
                        class="rounded-lg bg-black px-4 py-2 text-sm text-white hover:bg-gray-800">
                        Supprimer
                    </button>
                </div>
            </article>
        `).join("");

    } catch (error) {
        console.error("Erreur chargement messages:", error);
        messagesContainer.innerHTML = `
            <div class="p-8 text-center">
                <p class="text-red-600 font-medium">Impossible de charger les messages.</p>
                <p class="mt-2 text-sm text-gray-500">${escapeHTML(error.message || "Erreur inconnue")}</p>
                <button id="retry-load-messages" class="mt-4 rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100">
                    Réessayer
                </button>
            </div>
        `;
        const retryBtn = document.getElementById("retry-load-messages");
        if (retryBtn) retryBtn.addEventListener("click", loadMessages);
    }
}

// Lire un message
async function readMessage(id) {
    try {
        const message = await messageRequest(`${MESSAGES_API_URL}${id}`);
        if (!message) return;

        if (!message.is_read) {
            await messageRequest(`${MESSAGES_API_URL}${id}`, {
                method: "PATCH",
                body: JSON.stringify({ is_read: true })
            });
        }

        messageDetails.innerHTML = `
            <div>
                <p class="text-sm text-gray-500">Expéditeur</p>
                <p class="font-semibold text-gray-900">${escapeHTML(message.name)}</p>
            </div>

            <div>
                <p class="text-sm text-gray-500">Adresse e-mail</p>
                <a href="mailto:${escapeHTML(message.email)}" class="font-medium text-gray-900 underline">
                    ${escapeHTML(message.email)}
                </a>
            </div>

            <div>
                <p class="text-sm text-gray-500">Sujet</p>
                <p class="font-semibold text-gray-900">${escapeHTML(message.subject)}</p>
            </div>

            <div>
                <p class="text-sm text-gray-500">Date de réception</p>
                <p class="text-gray-900">${formatMessageDate(message.created_at)}</p>
            </div>

            <div>
                <p class="mb-2 text-sm text-gray-500">Message</p>
                <div class="whitespace-pre-line rounded-lg bg-gray-50 p-4 text-gray-800">
                    ${escapeHTML(message.message)}
                </div>
            </div>
        `;

        messageModal.classList.remove("hidden");
        messageModal.classList.add("flex");

        await loadMessages();

    } catch (error) {
        showMessageStatus(error.message, false);
    }
}

// Marquer un message comme lu
async function markMessageAsRead(id) {
    try {
        const result = await messageRequest(`${MESSAGES_API_URL}${id}`, {
            method: "PATCH",
            body: JSON.stringify({ is_read: true })
        });
        if (result === null) return;

        showMessageStatus("Message marqué comme lu !");
        await loadMessages();

    } catch (error) {
        showMessageStatus(error.message, false);
    }
}

// Supprimer un message
async function deleteMessage(id) {
    const confirmed = confirm("Voulez-vous vraiment supprimer ce message ?");
    if (!confirmed) return;

    try {
        await messageRequest(`${MESSAGES_API_URL}${id}`, { method: "DELETE" });
        showMessageStatus("Message supprimé avec succès !");
        await loadMessages();

    } catch (error) {
        showMessageStatus(error.message, false);
    }
}

// Fermer la fenêtre de lecture
function closeMessageModal() {
    if (!messageModal) return;
    messageModal.classList.add("hidden");
    messageModal.classList.remove("flex");
}

const closeModalBtn = document.getElementById("close-message-modal");
const closeModalBottomBtn = document.getElementById("close-message-modal-bottom");
if (closeModalBtn) closeModalBtn.addEventListener("click", closeMessageModal);
if (closeModalBottomBtn) closeModalBottomBtn.addEventListener("click", closeMessageModal);

// Charger les messages au démarrage
loadMessages();
