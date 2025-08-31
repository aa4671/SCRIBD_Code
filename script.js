class TempMailApp {
    constructor() {
        this.baseURL = 'https://api.mail.tm';
        this.token = null;
        this.emails = [];
        this.currentEmail = 'gcjgsci5g5oy@mechanicspedia.com';
        this.password = 'jbn7Z61nvK3UrcoZ';
        this.autoRefreshInterval = null;
        this.selectedEmailId = null;
        this.currentEmailData = null;
        
        this.init();
    }

    async init() {
        console.log('=== INITIALISATION TEMPMAIL ===');
        console.log('Email:', this.currentEmail);
        
        this.setupEventListeners();
        this.setupTheme();
        this.updateEmailDisplay();
        
        try {
            await this.authenticate();
            console.log('✅ Authentification réussie');
            
            await this.loadEmails();
            console.log('✅ Chargement initial terminé');
            
            this.startAutoRefresh();
            console.log('✅ Auto-refresh démarré');
            
        } catch (error) {
            console.error('❌ Erreur d\'initialisation:', error);
            this.showToast('Problème de connexion. Nouvelle tentative dans 5 secondes...', 'error');
            setTimeout(() => this.init(), 5000);
        }
    }

    setupEventListeners() {
        // Boutons existants
        const refreshBtn = document.getElementById('refreshBtn');
        refreshBtn.addEventListener('click', (e) => {
            this.addClickAnimation(e.target);
            this.loadEmails();
        });

        const themeToggle = document.getElementById('themeToggle');
        themeToggle.addEventListener('click', (e) => {
            this.addClickAnimation(e.target);
            this.toggleTheme();
        });

        const copyBtn = document.getElementById('copyEmail');
        copyBtn.addEventListener('click', (e) => {
            this.addClickAnimation(e.target);
            this.copyToClipboard(this.currentEmail);
        });

        document.getElementById('autoRefresh').addEventListener('change', (e) => {
            if (e.target.checked) {
                this.startAutoRefresh();
                this.showToast('Auto-refresh activé', 'success');
            } else {
                this.stopAutoRefresh();
                this.showToast('Auto-refresh désactivé', 'success');
            }
        });

        // Modal events
        const closeModal = document.getElementById('closeModal');
        closeModal.addEventListener('click', (e) => {
            this.addClickAnimation(e.target);
            this.closeEmailModal();
        });

        const modalOverlay = document.getElementById('modalOverlay');
        modalOverlay.addEventListener('click', () => {
            this.closeEmailModal();
        });

        // Échapper pour fermer la modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeEmailModal();
            }
        });

        // Actions de la modal
        const deleteBtn = document.getElementById('deleteEmailBtn');
        deleteBtn.addEventListener('click', (e) => {
            this.addClickAnimation(e.target);
            this.deleteCurrentEmail();
        });

        const replyBtn = document.getElementById('replyBtn');
        replyBtn.addEventListener('click', (e) => {
            this.addClickAnimation(e.target);
            this.replyToEmail();
        });
    }

    addClickAnimation(element) {
        element.style.transform = 'scale(0.95)';
        element.style.transition = 'transform 0.1s ease';
        
        setTimeout(() => {
            element.style.transform = 'scale(1)';
        }, 100);
    }

    setupTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        this.applyTheme(savedTheme);
    }

    applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        
        const themeIcon = document.querySelector('#themeToggle i');
        if (themeIcon) {
            themeIcon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
        }
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        this.applyTheme(newTheme);
        this.showToast(`Mode ${newTheme === 'dark' ? 'sombre' : 'clair'} activé`, 'success');
    }

    updateEmailDisplay() {
        document.getElementById('currentEmail').textContent = this.currentEmail;
    }

    async authenticate() {
        try {
            this.showLoading();
            this.updateStatus('Connexion...', 'warning');

            const response = await fetch(`${this.baseURL}/token`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/ld+json'
                },
                body: JSON.stringify({
                    address: this.currentEmail,
                    password: this.password
                })
            });

            if (response.ok) {
                const data = await response.json();
                this.token = data.token;
                this.updateStatus('Connecté', 'success');
                this.showToast('Connexion réussie!', 'success');
                
                setTimeout(() => this.loadEmails(), 1000);
                
            } else {
                const errorText = await response.text();
                console.error('Erreur d\'authentification:', response.status, errorText);
                throw new Error(`Erreur ${response.status}`);
            }
        } catch (error) {
            console.error('Erreur lors de l\'authentification:', error);
            this.updateStatus('Erreur de connexion', 'error');
            this.showToast('Erreur: ' + error.message, 'error');
            throw error;
        } finally {
            this.hideLoading();
        }
    }

    async loadEmails() {
        if (!this.token) {
            try {
                await this.authenticate();
            } catch (error) {
                return;
            }
        }

        try {
            const response = await fetch(`${this.baseURL}/messages?page=1`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Accept': 'application/ld+json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.emails = data['hydra:member'] || [];
                this.renderEmailsList();
                this.updateStats();
                this.updateLastUpdateTime();
                
                if (this.emails.length > 0) {
                    this.showToast(`${this.emails.length} message(s) trouvé(s)`, 'success');
                }
            } else if (response.status === 401) {
                this.token = null;
                await this.authenticate();
                return this.loadEmails();
            } else {
                throw new Error(`Erreur ${response.status}`);
            }
        } catch (error) {
            console.error('Erreur lors du chargement des emails:', error);
            this.showToast('Erreur: ' + error.message, 'error');
        }
    }

    renderEmailsList() {
        const emailsList = document.getElementById('emailsList');
        
        if (this.emails.length === 0) {
            emailsList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <h3>Aucun message</h3>
                    <p>Votre boîte de réception est vide. Les nouveaux messages apparaîtront ici automatiquement.</p>
                    <small>Email: gcjgsci5g5oy@mechanicspedia.com</small>
                </div>
            `;
            return;
        }

        emailsList.innerHTML = this.emails.map(email => `
            <div class="email-item ${email.id === this.selectedEmailId ? 'selected' : ''}" 
                 data-email-id="${email.id}">
                <div class="email-header">
                    <span class="email-from">${email.from?.name || email.from?.address || 'Expéditeur inconnu'}</span>
                    <span class="email-time">${this.formatDate(email.createdAt)}</span>
                </div>
                <div class="email-subject">${email.subject || 'Pas de sujet'}</div>
                <div class="email-preview">${email.intro || 'Aucun aperçu disponible'}</div>
            </div>
        `).join('');

        emailsList.querySelectorAll('.email-item').forEach(item => {
            item.addEventListener('click', () => {
                const emailId = item.dataset.emailId;
                this.openEmailModal(emailId);
            });
        });
    }

    async openEmailModal(emailId) {
        this.selectedEmailId = emailId;
        this.renderEmailsList(); // Re-render pour montrer la sélection

        try {
            const response = await fetch(`${this.baseURL}/messages/${emailId}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Accept': 'application/ld+json'
                }
            });

            if (response.ok) {
                const email = await response.json();
                this.currentEmailData = email;
                this.displayEmailInModal(email);
                
                // Ouvrir la modal avec animation
                const modal = document.getElementById('emailModal');
                modal.classList.add('show');
                
            } else if (response.status === 401) {
                this.token = null;
                await this.authenticate();
                return this.openEmailModal(emailId);
            }
        } catch (error) {
            console.error('Erreur lors du chargement de l\'email:', error);
            this.showToast('Erreur lors du chargement de l\'email', 'error');
        }
    }

    displayEmailInModal(email) {
        document.getElementById('modalSubject').textContent = email.subject || 'Pas de sujet';
        document.getElementById('modalFrom').textContent = email.from?.name || email.from?.address || 'Expéditeur inconnu';
        document.getElementById('modalTo').textContent = email.to?.[0]?.address || this.currentEmail;
        document.getElementById('modalDate').textContent = this.formatDate(email.createdAt);
        
        // Contenu de l'email
        const body = document.getElementById('modalBody');
        if (email.html) {
            body.innerHTML = email.html;
        } else if (email.text) {
            body.innerHTML = `<pre style="white-space: pre-wrap; font-family: inherit;">${email.text}</pre>`;
        } else {
            body.innerHTML = '<p style="color: var(--text-secondary);">Aucun contenu disponible</p>';
        }
    }

    closeEmailModal() {
        const modal = document.getElementById('emailModal');
        modal.classList.remove('show');
        this.selectedEmailId = null;
        this.renderEmailsList();
    }

    async deleteCurrentEmail() {
        if (!this.currentEmailData) return;
        
        try {
            const response = await fetch(`${this.baseURL}/messages/${this.currentEmailData.id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });
            
            if (response.ok) {
                this.showToast('Email supprimé', 'success');
                this.closeEmailModal();
                this.loadEmails(); // Recharger la liste
            } else {
                throw new Error('Erreur lors de la suppression');
            }
        } catch (error) {
            this.showToast('Erreur lors de la suppression', 'error');
        }
    }

    replyToEmail() {
        if (!this.currentEmailData) return;
        
        const subject = this.currentEmailData.subject || '';
        const replySubject = subject.startsWith('Re:') ? subject : `Re: ${subject}`;
        const fromEmail = this.currentEmailData.from?.address || '';
        
        const mailtoLink = `mailto:${fromEmail}?subject=${encodeURIComponent(replySubject)}`;
        window.open(mailtoLink);
        
        this.showToast('Client email ouvert', 'success');
    }

    updateStats() {
        document.getElementById('totalEmails').textContent = this.emails.length;
    }

    updateLastUpdateTime() {
        const now = new Date();
        const timeString = now.toLocaleTimeString('fr-FR', {
            hour: '2-digit',
            minute: '2-digit'
        });
        document.getElementById('lastUpdate').textContent = timeString;
    }

    updateStatus(text, type) {
        const statusText = document.getElementById('statusText');
        const statusDot = document.getElementById('statusDot');
        
        statusText.textContent = text;
        statusDot.className = `status-dot ${type}`;
    }

    startAutoRefresh() {
        this.stopAutoRefresh();
        this.autoRefreshInterval = setInterval(() => {
            this.loadEmails();
        }, 10000);
    }

    stopAutoRefresh() {
        if (this.autoRefreshInterval) {
            clearInterval(this.autoRefreshInterval);
            this.autoRefreshInterval = null;
        }
    }

    showLoading() {
        document.getElementById('loadingOverlay').classList.add('show');
    }

    hideLoading() {
        document.getElementById('loadingOverlay').classList.remove('show');
    }

    showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `<div>${message}</div>`;

        document.getElementById('toastContainer').appendChild(toast);
        
        setTimeout(() => toast.classList.add('show'), 100);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            this.showToast('Email copié dans le presse-papiers!');
        }).catch(() => {
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            this.showToast('Email copié dans le presse-papiers!');
        });
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now - date;
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return 'À l\'instant';
        if (minutes < 60) return `Il y a ${minutes}m`;
        if (hours < 24) return `Il y a ${hours}h`;
        if (days < 7) return `Il y a ${days}j`;
        return date.toLocaleDateString('fr-FR');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new TempMailApp();
});
