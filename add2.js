/**
 * GESTIONNAIRE DE PUBLICITÉS - DÉFILEMENT MÊME AVEC 1 SEULE PUB
 * Fichier : ads-manager.js
 */
(function () {
    // 1. STYLES CSS : ANIMATION DE DÉFILEMENT CONTINU
    const style = document.createElement('style');
    style.innerHTML = `
      .ad-banner-container {
        position: relative;
        overflow: hidden;
        border-radius: 8px;
        background-color: #0f172a;
        border: 1px solid #334155;
        min-height: 150px;
        width: 100%;
        display: flex;
      }
      .ad-slide {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        transform: translateX(100%);
        transition: transform 0.6s ease-in-out, opacity 0.6s ease-in-out;
        pointer-events: none;
      }
      .ad-slide.active {
        opacity: 1;
        transform: translateX(0);
        pointer-events: auto;
      }
      .ad-slide.exit {
        opacity: 0;
        transform: translateX(-100%);
        pointer-events: none;
      }
      .ad-slide img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
        object-fit: contain;
      }
      .ad-badge {
        position: absolute;
        top: 4px;
        right: 4px;
        background: rgba(0,0,0,0.6);
        color: #94a3b8;
        font-size: 9px;
        padding: 2px 6px;
        border-radius: 4px;
        z-index: 10;
      }
    `;
    document.head.appendChild(style);

    let activeAds = [];
    let carouselIntervals = {};
    const STORAGE_KEY = 'app_ads_data';

    document.addEventListener("DOMContentLoaded", () => {
        injectAdsAdminModal();
        initAdsTableAndFetch();
    });

    function getStoredAds() {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    }

    function saveAdsToStorage(ads) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ads));
    }

    function initAdsTableAndFetch() {
        const allAds = getStoredAds();
        const today = new Date().toISOString().split('T')[0];
        activeAds = allAds.filter(ad => !ad.expiry_date || ad.expiry_date >= today);

        if (activeAds.length !== allAds.length) {
            saveAdsToStorage(activeAds);
        }

        renderAdsOnPage();
        renderAdsAdminList();
    }

    // 2. RENDU ET DUPLICATION SI 1 SEULE PUB
    function renderAdsOnPage() {
        const positions = ['top', 'left', 'right'];

        positions.forEach(pos => {
            const containerId = pos === 'top' ? 'promo-top-banner' : `promo-sidebar-${pos}`;
            const container = document.getElementById(containerId);
            if (!container) return;

            let adsForPos = activeAds.filter(a => a.position === pos);

            if (adsForPos.length === 0) {
                container.innerHTML = '';
                return;
            }

            // ASTUCE : Si 1 seule pub, on la duplique pour permettre le défilement en boucle
            if (adsForPos.length === 1) {
                adsForPos = [adsForPos[0], adsForPos[0]];
            }

            const slidesHTML = adsForPos.map((ad, index) => `
                <div class="ad-slide ${index === 0 ? 'active' : ''}" data-index="${index}">
                  <a href="${ad.target_url || '#'}" target="_blank" rel="noopener noreferrer">
                    <span class="ad-badge">Sponsorisé</span>
                    <img src="${ad.image_url}" alt="${ad.title}" />
                  </a>
                </div>
            `).join('');

            container.innerHTML = `<div class="ad-banner-container" id="carousel-${containerId}">${slidesHTML}</div>`;

            // Lancement systématique de l'animation
            startCarousel(containerId, adsForPos.length);
        });
    }

    // 3. LOGIQUE DU CARROUSEL
    function startCarousel(containerId, count) {
        if (carouselIntervals[containerId]) clearInterval(carouselIntervals[containerId]);

        let currentIndex = 0;
        const bannerElement = document.getElementById(`carousel-${containerId}`);

        const nextSlide = () => {
            const container = document.getElementById(containerId);
            if (!container) return;

            const slides = container.querySelectorAll('.ad-slide');
            if (slides.length === 0) return;

            slides[currentIndex].classList.remove('active');
            slides[currentIndex].classList.add('exit');

            const previousIndex = currentIndex;
            currentIndex = (currentIndex + 1) % count;

            slides[currentIndex].classList.remove('exit');
            slides[currentIndex].classList.add('active');

            setTimeout(() => {
                slides[previousIndex].classList.remove('exit');
            }, 600);
        };

        // Défilement toutes les 3,5 secondes
        let interval = setInterval(nextSlide, 3500);
        carouselIntervals[containerId] = interval;

        if (bannerElement) {
            bannerElement.addEventListener('mouseenter', () => clearInterval(interval));
            bannerElement.addEventListener('mouseleave', () => {
                interval = setInterval(nextSlide, 3500);
                carouselIntervals[containerId] = interval;
            });
        }
    }

    // 4. MODALE ET FONCTIONS ADMIN
    function injectAdsAdminModal() {
        const modalHTML = `
        <div id="adsAdminModal" class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md hidden">
          <div class="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto text-slate-100">
            <button onclick="toggleAdsAdminModal()" class="absolute top-4 right-4 text-slate-400 hover:text-white transition">✕</button>
            <h2 class="text-xl font-bold text-white mb-4">📢 Gestion des Publicités</h2>
            <form id="adForm" onsubmit="handleSaveAd(event)" class="space-y-4 bg-slate-950/50 p-4 rounded-xl border border-slate-800">
              <h3 class="text-xs font-bold uppercase tracking-wider text-indigo-400">Ajouter une Publicité</h3>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">Titre de la campagne</label>
                <input type="text" id="adTitle" required placeholder="ex: Promo Eté" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold text-slate-300 mb-1">Emplacement</label>
                  <select id="adPosition" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white">
                    <option value="top">Haut (Bannière)</option>
                    <option value="left">Gauche (Sidebar)</option>
                    <option value="right">Droite (Sidebar)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold text-slate-300 mb-1">Date d'expiration</label>
                  <input type="date" id="adExpiryDate" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">Image (URL ou Fichier)</label>
                <div class="flex gap-4 mb-2">
                  <label class="text-xs text-slate-300 cursor-pointer"><input type="radio" name="adImgSource" value="url" checked onclick="toggleAdImgSource('url')" /> Lien URL</label>
                  <label class="text-xs text-slate-300 cursor-pointer"><input type="radio" name="adImgSource" value="file" onclick="toggleAdImgSource('file')" /> Fichier Local</label>
                </div>
                <div id="adUrlContainer"><input type="url" id="adImageUrl" placeholder="https://..." class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" /></div>
                <div id="adFileContainer" class="hidden"><input type="file" id="adImageFile" accept="image/*" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-300" /></div>
              </div>
              <div>
                <label class="block text-xs font-semibold text-slate-300 mb-1">Lien de destination</label>
                <input type="url" id="adTargetUrl" placeholder="https://..." class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              </div>
              <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-2.5 rounded-lg transition">💾 Enregistrer la Publicité</button>
            </form>
            <div class="mt-6">
              <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Publicités Actives</h3>
              <div id="adsListContainer" class="space-y-2 max-h-48 overflow-y-auto pr-1"></div>
            </div>
          </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    function renderAdsAdminList() {
        const list = document.getElementById('adsListContainer');
        if (!list) return;

        if (activeAds.length === 0) {
            list.innerHTML = '<p class="text-xs text-slate-500 italic">Aucune publicité enregistrée.</p>';
            return;
        }

        list.innerHTML = activeAds.map(ad => `
          <div class="flex items-center justify-between p-2 bg-slate-800 rounded-lg border border-slate-700 text-xs">
            <div class="flex items-center gap-3 overflow-hidden">
              <img src="${ad.image_url}" class="w-8 h-8 object-cover rounded" />
              <div class="truncate">
                <p class="font-bold text-white truncate">${ad.title}</p>
                <p class="text-[10px] text-slate-400">Position: ${ad.position}</p>
              </div>
            </div>
            <button onclick="deleteAd('${ad.id}')" class="text-rose-400 hover:text-rose-300 font-bold px-2">🗑️</button>
          </div>
        `).join('');
    }

    window.handleSaveAd = async function (e) {
        e.preventDefault();
        const title = document.getElementById('adTitle').value;
        const position = document.getElementById('adPosition').value;
        const expiryDate = document.getElementById('adExpiryDate').value || null;
        const targetUrl = document.getElementById('adTargetUrl').value;
        const imgSource = document.querySelector('input[name="adImgSource"]:checked').value;

        let imageUrl = "";

        if (imgSource === 'url') {
            imageUrl = document.getElementById('adImageUrl').value;
        } else {
            const fileInput = document.getElementById('adImageFile');
            if (fileInput.files.length > 0) {
                imageUrl = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = e => resolve(e.target.result);
                    reader.readAsDataURL(fileInput.files[0]);
                });
            }
        }

        if (!imageUrl) {
            alert("Veuillez renseigner une image.");
            return;
        }

        const newAd = { id: 'ad_' + Date.now(), title, position, expiry_date: expiryDate, image_url: imageUrl, target_url: targetUrl };
        const currentAds = getStoredAds();
        currentAds.unshift(newAd);
        saveAdsToStorage(currentAds);

        document.getElementById('adForm').reset();
        initAdsTableAndFetch();
        toggleAdsAdminModal();
    };

    window.deleteAd = function (id) {
        if (!confirm("Supprimer cette publicité ?")) return;
        saveAdsToStorage(getStoredAds().filter(ad => ad.id !== id));
        initAdsTableAndFetch();
    };

    window.toggleAdsAdminModal = () => document.getElementById('adsAdminModal').classList.toggle('hidden');
    window.openAdsAdmin = () => toggleAdsAdminModal();
    window.toggleAdImgSource = (type) => {
        document.getElementById('adUrlContainer').classList.toggle('hidden', type !== 'url');
        document.getElementById('adFileContainer').classList.toggle('hidden', type !== 'file');
    };
})();