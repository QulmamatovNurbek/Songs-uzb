// ═══════════════════════════════════════════
// O'zbek Musiqa — JavaScript
// iTunes Search API (JSONP) + YouTube embed
// ═══════════════════════════════════════════

// ── DOM ──
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const resultsGrid = document.getElementById('results-grid');
const resultsHeader = document.getElementById('results-header');
const resultsCount = document.getElementById('results-count');
const loadingEl = document.getElementById('loading');
const skeletonGrid = document.getElementById('skeleton-grid');
const noResults = document.getElementById('no-results');
const errorMsg = document.getElementById('error-msg');
const errorText = document.getElementById('error-text');
const playerOverlay = document.getElementById('player-overlay');
const playerTitle = document.getElementById('player-title');
const playerArtist = document.getElementById('player-artist');
const playerArt = document.getElementById('player-art');
const playerAudio = document.getElementById('player-audio');
const playerClose = document.getElementById('player-close');
const playerYtBtn = document.getElementById('player-yt-btn');
const ytOverlay = document.getElementById('yt-overlay');
const ytIframe = document.getElementById('yt-iframe');
const ytClose = document.getElementById('yt-close');
const ytLoading = document.getElementById('yt-loading');
const welcomeSection = document.getElementById('welcome-section');
const statsRow = document.getElementById('stats-row');
const particlesCanvas = document.getElementById('particles-canvas');

// ── Particle system ──
function initParticles() {
    var ctx = particlesCanvas.getContext('2d');
    var w, h, particles = [];
    function resize() {
        w = particlesCanvas.width = window.innerWidth;
        h = particlesCanvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    function Particle() { this.reset(); }
    Particle.prototype.reset = function () {
        this.x = Math.random() * w;
        this.y = Math.random() * h;
        this.size = Math.random() * 2 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.4;
        this.speedY = (Math.random() - 0.5) * 0.4;
        this.opacity = Math.random() * 0.4 + 0.1;
        this.hue = Math.random() > 0.5 ? 270 : 220;
    };
    Particle.prototype.update = function () {
        this.x += this.speedX;
        this.y += this.speedY;
        if (this.x < 0 || this.x > w || this.y < 0 || this.y > h) this.reset();
    };
    Particle.prototype.draw = function () {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = 'hsla(' + this.hue + ', 80%, 70%, ' + this.opacity + ')';
        ctx.fill();
    };

    for (var i = 0; i < 80; i++) particles.push(new Particle());

    function animate() {
        ctx.clearRect(0, 0, w, h);
        for (var i = 0; i < particles.length; i++) {
            particles[i].update();
            particles[i].draw();
        }
        for (var i = 0; i < particles.length; i++) {
            for (var j = i + 1; j < particles.length; j++) {
                var dx = particles[i].x - particles[j].x;
                var dy = particles[i].y - particles[j].y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 120) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = 'rgba(168,85,247,' + (0.08 * (1 - dist / 120)) + ')';
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }
        requestAnimationFrame(animate);
    }
    animate();
}
initParticles();

// ── UI helpers ──
function hideAll() {
    resultsGrid.innerHTML = '';
    resultsHeader.style.display = 'none';
    loadingEl.classList.remove('active');
    skeletonGrid.classList.remove('active');
    noResults.classList.remove('active');
    errorMsg.classList.remove('active');
}

function showLoading() {
    hideAll();
    welcomeSection.style.display = 'none';
    statsRow.style.display = 'none';
    loadingEl.classList.add('active');
    skeletonGrid.classList.add('active');
}

function showError(msg) {
    hideAll();
    errorText.textContent = msg;
    errorMsg.classList.add('active');
}

function showNoResults() {
    hideAll();
    noResults.classList.add('active');
}

function formatDuration(ms) {
    if (!ms) return '';
    var totalSec = Math.floor(ms / 1000);
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
}

// ── iTunes Search API (JSONP) ──
var jsonpCounter = 0;

function searchItunes(query) {
    return new Promise(function (resolve, reject) {
        var callbackName = '_itunesCb_' + (jsonpCounter++);
        var script = document.createElement('script');
        var timer = setTimeout(function () {
            cleanup();
            reject(new Error('Timeout'));
        }, 12000);

        function cleanup() {
            clearTimeout(timer);
            delete window[callbackName];
            if (script.parentNode) script.parentNode.removeChild(script);
        }

        window[callbackName] = function (data) {
            cleanup();
            resolve(data);
        };

        script.src = 'https://itunes.apple.com/search?term=' +
            encodeURIComponent(query) +
            '&media=music&limit=25&callback=' + callbackName;
        script.onerror = function () {
            cleanup();
            reject(new Error('Tarmoq xatosi'));
        };
        document.head.appendChild(script);
    });
}

// ── YouTube Video ID topish (Vercel API + CORS proxy fallback) ──
function findYoutubeVideoId(query) {
    // 1-usul: Vercel serverless API (deploy qilinganda ishlaydi)
    function tryVercelApi() {
        return new Promise(function (resolve, reject) {
            var xhr = new XMLHttpRequest();
            xhr.open('GET', '/api/youtube?q=' + encodeURIComponent(query), true);
            xhr.timeout = 10000;
            xhr.onload = function () {
                if (xhr.status === 200) {
                    try {
                        var data = JSON.parse(xhr.responseText);
                        if (data.videos && data.videos.length > 0) {
                            resolve(data.videos[0]);
                            return;
                        }
                    } catch (e) { }
                }
                reject(new Error('Vercel API ishlamadi'));
            };
            xhr.onerror = function () { reject(new Error('Tarmoq')); };
            xhr.ontimeout = function () { reject(new Error('Timeout')); };
            xhr.send();
        });
    }

    // 2-usul: CORS proxy orqali YouTube search sahifasidan videoId olish
    function tryCorsProxy(proxyBase) {
        return new Promise(function (resolve, reject) {
            var ytUrl = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(query);
            var url = proxyBase + encodeURIComponent(ytUrl);
            var xhr = new XMLHttpRequest();
            xhr.open('GET', url, true);
            xhr.timeout = 12000;
            xhr.onload = function () {
                if (xhr.status === 200) {
                    var matches = xhr.responseText.match(/"videoId":"([a-zA-Z0-9_\-]{11})"/g);
                    if (matches && matches.length > 0) {
                        var seen = {};
                        for (var i = 0; i < matches.length; i++) {
                            var m = matches[i].match(/"videoId":"([a-zA-Z0-9_\-]{11})"/);
                            if (m && !seen[m[1]]) {
                                resolve(m[1]);
                                return;
                            }
                        }
                    }
                }
                reject(new Error('Proxy ishlamadi'));
            };
            xhr.onerror = function () { reject(new Error('Tarmoq')); };
            xhr.ontimeout = function () { reject(new Error('Timeout')); };
            xhr.send();
        });
    }

    // Ketma-ket sinab ko'rish: Vercel API → CORS proxy 1 → CORS proxy 2
    return tryVercelApi()
        .catch(function () {
            console.log('Vercel API ishlamadi, corsproxy sinab korilmoqda...');
            return tryCorsProxy('https://corsproxy.io/?url=');
        })
        .catch(function () {
            console.log('corsproxy ishlamadi, allorigins sinab korilmoqda...');
            return tryCorsProxy('https://api.allorigins.win/raw?url=');
        })
        .catch(function () {
            console.log('allorigins ishlamadi, corsproxy.org sinab korilmoqda...');
            return tryCorsProxy('https://corsproxy.org/?url=');
        });
}

// ── Natijalar ko'rsatish ──
function renderResults(results) {
    hideAll();
    var tracks = results.filter(function (r) {
        return r.kind === 'song' && r.previewUrl;
    });

    if (tracks.length === 0) {
        showNoResults();
        return;
    }

    resultsHeader.style.display = 'block';
    resultsCount.textContent = tracks.length + " ta qo'shiq topildi";

    tracks.forEach(function (track, idx) {
        var artwork = (track.artworkUrl100 || track.artworkUrl60 || '')
            .replace('100x100', '300x300')
            .replace('60x60', '300x300');
        var duration = formatDuration(track.trackTimeMillis);

        var card = document.createElement('div');
        card.className = 'song-card';
        card.innerHTML =
            '<div class="card-thumb">' +
            '<img src="' + artwork + '" alt="' + track.trackName + '" loading="lazy">' +
            '<div class="play-overlay"><div class="play-circle">\u25B6</div></div>' +
            (duration ? '<span class="duration-badge">' + duration + '</span>' : '') +
            '</div>' +
            '<div class="card-body">' +
            '<h3>' + track.trackName + '</h3>' +
            '<div class="artist">\uD83C\uDFA4 ' + track.artistName + '</div>' +
            '<div class="album">\uD83D\uDCBF ' + (track.collectionName || '') + '</div>' +
            '</div>';

        card.addEventListener('click', function () { openPlayer(track); });

        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        setTimeout(function () {
            card.style.transition = 'all 0.4s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, idx * 50);

        resultsGrid.appendChild(card);
    });
}

// ── Qidirish ──
function performSearch(query) {
    if (!query || !query.trim()) return;
    showLoading();

    searchItunes(query.trim())
        .then(function (data) {
            if (data && data.results) {
                renderResults(data.results);
            } else {
                showNoResults();
            }
        })
        .catch(function (e) {
            console.error('Qidirish xatosi:', e);
            showError("Qidirishda xatolik. Internetni tekshirib qaytadan urinib ko'ring.");
        });
}

// ── Hodisalar ──
searchBtn.addEventListener('click', function () { performSearch(searchInput.value); });
searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') performSearch(searchInput.value);
});

document.querySelectorAll('.tag-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
        searchInput.value = btn.dataset.query;
        performSearch(btn.dataset.query);
    });
});

// ── Preview Pleyer ──
var currentTrack = null;

function openPlayer(track) {
    currentTrack = track;
    playerTitle.textContent = track.trackName;
    playerArtist.textContent = track.artistName;
    var artwork = (track.artworkUrl100 || '').replace('100x100', '600x600');
    playerArt.src = artwork;
    playerAudio.src = track.previewUrl;
    playerAudio.play();
    playerOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closePlayerModal() {
    playerOverlay.classList.remove('active');
    playerAudio.pause();
    playerAudio.src = '';
    document.body.style.overflow = '';
}

playerClose.addEventListener('click', closePlayerModal);
playerOverlay.addEventListener('click', function (e) {
    if (e.target === playerOverlay) closePlayerModal();
});

// ── YouTube to'liq eshitish (sayt ichida!) ──
playerYtBtn.addEventListener('click', function () {
    if (!currentTrack) return;
    var q = currentTrack.trackName + ' ' + currentTrack.artistName + ' official';

    // Preview ni to'xtatish
    playerAudio.pause();
    closePlayerModal();

    // YouTube modal ochish va loading ko'rsatish
    ytOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    ytIframe.src = '';
    ytLoading.style.display = 'block';

    // YouTube dan video ID topish
    findYoutubeVideoId(q)
        .then(function (videoId) {
            ytLoading.style.display = 'none';
            ytIframe.src = 'https://www.youtube.com/embed/' + videoId + '?autoplay=1&rel=0';
        })
        .catch(function (err) {
            console.error('YouTube xatosi:', err);
            // Fallback — birinchi iTunes natijasi nomi bilan qidiramiz
            var q2 = currentTrack.trackName + ' ' + currentTrack.artistName;
            findYoutubeVideoId(q2)
                .then(function (videoId) {
                    ytLoading.style.display = 'none';
                    ytIframe.src = 'https://www.youtube.com/embed/' + videoId + '?autoplay=1&rel=0';
                })
                .catch(function () {
                    ytLoading.style.display = 'none';
                    ytLoading.style.display = 'block';
                    ytLoading.innerHTML = '<p style="color:#fca5a5">\u26A0\uFE0F Video topilmadi. Qaytadan urinib ko\'ring.</p>';
                });
        });
});

function closeYt() {
    ytOverlay.classList.remove('active');
    ytIframe.src = '';
    document.body.style.overflow = '';
    ytLoading.style.display = 'none';
    // Reset loading text
    ytLoading.innerHTML = '<div class="music-loader"><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div></div><p>\uD83C\uDFB5 YouTube dan qidirilmoqda...</p>';
}

ytClose.addEventListener('click', closeYt);
ytOverlay.addEventListener('click', function (e) {
    if (e.target === ytOverlay) closeYt();
});

document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        closeYt();
        closePlayerModal();
    }
});
