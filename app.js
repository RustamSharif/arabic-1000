const tg = window.Telegram.WebApp;
tg.expand();

const STORAGE_KEY = 'arabic_1000_learned_ids';
const SESSION_SIZE = 20;

let allWords = [];
let learnedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
let queue = [];
let currentIndex = 0;
let selectedCategory = 'all';
let isReverse = false;

const card = document.getElementById('card');
const frontMainText = document.getElementById('front-main-text');
const backTopText = document.getElementById('back-top-text');
const transcriptionText = document.getElementById('transcription-text');
const backMainText = document.getElementById('back-main-text');
const frontHint = document.getElementById('front-hint');
const cardCatTag = document.getElementById('card-cat-tag');
const cardCatTagBack = document.getElementById('card-cat-tag-back');
const progressText = document.getElementById('progress-text');
const learnedStats = document.getElementById('learned-stats');
const progressFill = document.getElementById('progress-fill');
const categorySelect = document.getElementById('category-select');
const modeBtn = document.getElementById('mode-btn');
const resetBtn = document.getElementById('reset-btn');
const speakBtnFront = document.getElementById('speak-btn-front');
const speakBtnBack = document.getElementById('speak-btn-back');

async function initApp() {
    try {
        const response = await fetch('words.json?v=' + Date.now());
        allWords = await response.json();
        populateCategories();
        buildQueue();
        updateStats();
        renderCard();
    } catch (error) {
        backMainText.textContent = 'Ошибка загрузки словаря';
        console.error(error);
    }
}

function populateCategories() {
    categorySelect.innerHTML = '<option value="all">Все темы (' + allWords.length + ')</option>';
    const categories = [...new Set(allWords.map(w => w.cat))];
    categories.forEach(cat => {
        const count = allWords.filter(w => w.cat === cat).length;
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = `${cat} (${count})`;
        categorySelect.appendChild(option);
    });
}

function buildQueue() {
    const filtered = selectedCategory === 'all'
        ? allWords
        : allWords.filter(w => w.cat === selectedCategory);

    const unlearned = filtered.filter(w => !learnedIds.has(w.id));
    const sourcePool = unlearned.length > 0 ? unlearned : filtered;

    queue = sourcePool.slice(0, SESSION_SIZE);
    currentIndex = 0;
}

function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...learnedIds]));
    updateStats();
}

function updateStats() {
    const filtered = selectedCategory === 'all'
        ? allWords
        : allWords.filter(w => w.cat === selectedCategory);

    const learnedInScope = filtered.filter(w => learnedIds.has(w.id)).length;
    const totalInScope = filtered.length;
    const percent = totalInScope > 0 ? Math.round((learnedInScope / totalInScope) * 100) : 0;

    learnedStats.textContent = `Выучено: ${learnedInScope} / ${totalInScope} (${percent}%)`;
    progressFill.style.width = `${percent}%`;
}

function renderCard() {
    if (queue.length === 0) return;
    card.classList.remove('flipped');
    const current = queue[currentIndex];

    setTimeout(() => {
        cardCatTag.textContent = current.cat;
        cardCatTagBack.textContent = current.cat;
        transcriptionText.textContent = `[${current.tr}]`;
        progressText.textContent = `Урок: ${currentIndex + 1} из ${queue.length}`;

        if (!isReverse) {
            // Режим: Арабский -> Русский
            frontMainText.textContent = current.ar;
            frontMainText.dir = 'rtl';
            frontMainText.className = 'arabic-word';
            speakBtnFront.classList.remove('hidden');
            frontHint.textContent = 'Нажмите на карточку, чтобы увидеть перевод';

            backTopText.textContent = current.ar;
            backTopText.dir = 'rtl';
            backTopText.className = 'arabic-word-small';

            backMainText.textContent = current.ru;
            backMainText.dir = 'ltr';
            backMainText.className = 'translation';
        } else {
            // Режим: Русский -> Арабский
            frontMainText.textContent = current.ru;
            frontMainText.dir = 'ltr';
            frontMainText.className = 'russian-front-word';
            speakBtnFront.classList.add('hidden');
            frontHint.textContent = 'Вспомните по-арабски и нажмите на карточку';

            backTopText.textContent = current.ru;
            backTopText.dir = 'ltr';
            backTopText.className = 'russian-back-small';

            backMainText.textContent = current.ar;
            backMainText.dir = 'rtl';
            backMainText.className = 'arabic-back-main';
        }
    }, 150);
}

function speakCurrentWord() {
    if (!queue[currentIndex]) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(queue[currentIndex].ar);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
}

card.addEventListener('click', (e) => {
    if (e.target === speakBtnFront || e.target === speakBtnBack) return;
    card.classList.toggle('flipped');
});

speakBtnFront.addEventListener('click', speakCurrentWord);
speakBtnBack.addEventListener('click', speakCurrentWord);

modeBtn.addEventListener('click', () => {
    isReverse = !isReverse;
    modeBtn.textContent = isReverse ? 'РУ → АР' : 'АР → РУ';
    modeBtn.classList.toggle('active', isReverse);
    renderCard();
});

categorySelect.addEventListener('change', (e) => {
    selectedCategory = e.target.value;
    buildQueue();
    updateStats();
    renderCard();
});

resetBtn.addEventListener('click', () => {
    const confirmText = 'Сбросить весь прогресс изученных слов?';
    if (tg.showConfirm) {
        tg.showConfirm(confirmText, (confirmed) => {
            if (confirmed) {
                learnedIds.clear();
                saveProgress();
                buildQueue();
                renderCard();
            }
        });
    } else if (confirm(confirmText)) {
        learnedIds.clear();
        saveProgress();
        buildQueue();
        renderCard();
    }
});

document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const level = btn.dataset.level;
        const currentWord = queue[currentIndex];

        if (level === 'easy') {
            learnedIds.add(currentWord.id);
            saveProgress();
        } else if (level === 'hard') {
            learnedIds.delete(currentWord.id);
            saveProgress();
            queue.splice(currentIndex + 3, 0, currentWord);
        } else if (level === 'medium') {
            queue.push(currentWord);
        }

        currentIndex++;
        if (currentIndex >= queue.length) {
            const msg = 'Урок завершен! Начинаем следующую порцию слов.';
            if (tg.showAlert) {
                tg.showAlert(msg);
            }
            buildQueue();
        }
        renderCard();
    });
});

initApp();
