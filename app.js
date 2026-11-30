const tg = window.Telegram.WebApp;
tg.expand();

const STORAGE_KEY = 'arabic_1000_learned_ids';
const SENTENCES_STORAGE_KEY = 'arabic_1000_sentences_done';
const SESSION_SIZE = 20;
const DICT_FILES = ['words.json', 'level3.json', 'level4.json'];

// --- ПЕРЕМЕННЫЕ КАРТОЧЕК ---
let allWords = [];
let learnedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
let queue = [];
let currentIndex = 0;
let selectedLevel = 1;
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
const levelTabs = document.querySelectorAll('.level-tab');

// --- ПЕРЕМЕННЫЕ КОНСТРУКТОРА ФРАЗ ---
let allSentences = [];
let completedSentences = new Set(JSON.parse(localStorage.getItem(SENTENCES_STORAGE_KEY) || '[]'));
let builderQueue = [];
let builderIndex = 0;
let builderSelectedCat = 'all';
let selectedChips = [];
let bankChips = [];
let isSentenceChecked = false;

const builderCatSelect = document.getElementById('builder-cat-select');
const builderResetBtn = document.getElementById('builder-reset-btn');
const builderStats = document.getElementById('builder-stats');
const builderProgress = document.getElementById('builder-progress');
const builderProgressFill = document.getElementById('builder-progress-fill');
const builderCatTag = document.getElementById('builder-cat-tag');
const builderRuText = document.getElementById('builder-ru-text');
const builderAnswerZone = document.getElementById('builder-answer-zone');
const builderPlaceholder = document.getElementById('builder-placeholder');
const builderBank = document.getElementById('builder-bank');
const builderFeedback = document.getElementById('builder-feedback');
const feedbackStatus = document.getElementById('feedback-status');
const feedbackAr = document.getElementById('feedback-ar');
const feedbackTr = document.getElementById('feedback-tr');
const builderSpeakBtn = document.getElementById('builder-speak-btn');
const builderClearBtn = document.getElementById('builder-clear-btn');
const builderCheckBtn = document.getElementById('builder-check-btn');

// --- ОБЩИЕ ФУНКЦИИ ---
function speakArabic(text) {
    if (!text) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
}

async function fetchJsonSafe(file) {
    try {
        const res = await fetch(`${file}?v=${Date.now()}`);
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

// --- ПЕРЕКЛЮЧЕНИЕ НИЖНИХ ВКЛАДОК ---
document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const targetId = tab.dataset.target;
        document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        document.querySelectorAll('.view-section').forEach(sec => {
            sec.classList.toggle('hidden', sec.id !== targetId);
        });
    });
});

// --- ЛОГИКА КАРТОЧЕК ---
async function initCards() {
    const chunks = await Promise.all(DICT_FILES.map(fetchJsonSafe));
    const merged = chunks.flat();

    if (merged.length === 0) {
        backMainText.textContent = 'Ошибка загрузки словаря';
        return;
    }

    const byId = new Map();
    merged.forEach(item => byId.set(item.id, item));
    allWords = Array.from(byId.values()).sort((a, b) => a.id - b.id);

    updateLevelTabsState();
    populateCategories();
    buildQueue();
    updateStats();
    renderCard();
}

function getLevelWords() {
    return allWords.filter(w => (w.level || 1) === selectedLevel);
}

function updateLevelTabsState() {
    levelTabs.forEach(tab => {
        const lvl = Number(tab.dataset.level);
        const hasWords = allWords.some(w => (w.level || 1) === lvl);
        tab.classList.toggle('locked', !hasWords);
        tab.classList.toggle('active', lvl === selectedLevel);
    });
}

function populateCategories() {
    const levelWords = getLevelWords();
    categorySelect.innerHTML = `<option value="all">Все темы уровня (${levelWords.length})</option>`;
    const categories = [...new Set(levelWords.map(w => w.cat))];
    categories.forEach(cat => {
        const count = levelWords.filter(w => w.cat === cat).length;
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = `${cat} (${count})`;
        categorySelect.appendChild(option);
    });
    selectedCategory = 'all';
}

function buildQueue() {
    const levelWords = getLevelWords();
    const filtered = selectedCategory === 'all'
        ? levelWords
        : levelWords.filter(w => w.cat === selectedCategory);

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
    const levelWords = getLevelWords();
    const filtered = selectedCategory === 'all'
        ? levelWords
        : levelWords.filter(w => w.cat === selectedCategory);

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

levelTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        const targetLvl = Number(tab.dataset.level);
        const hasWords = allWords.some(w => (w.level || 1) === targetLvl);
        if (!hasWords) {
            const msg = 'Слова для этого уровня скоро появятся!';
            if (tg.showAlert) tg.showAlert(msg);
            else alert(msg);
            return;
        }
        selectedLevel = targetLvl;
        updateLevelTabsState();
        populateCategories();
        buildQueue();
        updateStats();
        renderCard();
    });
});

card.addEventListener('click', (e) => {
    if (e.target === speakBtnFront || e.target === speakBtnBack) return;
    card.classList.toggle('flipped');
});

speakBtnFront.addEventListener('click', () => speakArabic(queue[currentIndex]?.ar));
speakBtnBack.addEventListener('click', () => speakArabic(queue[currentIndex]?.ar));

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

document.querySelectorAll('#cards-view .btn').forEach(btn => {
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
            if (tg.showAlert) tg.showAlert(msg);
            buildQueue();
        }
        renderCard();
    });
});

// --- ЛОГИКА КОНСТРУКТОРА ФРАЗ ---
async function initBuilder() {
    const data = await fetchJsonSafe('sentences.json');
    if (data.length === 0) {
        builderRuText.textContent = 'Файл sentences.json пока не загружен';
        return;
    }
    allSentences = data;
    populateBuilderCategories();
    buildBuilderQueue();
    updateBuilderStats();
    renderSentence();
}

function populateBuilderCategories() {
    builderCatSelect.innerHTML = `<option value="all">Все темы фраз (${allSentences.length})</option>`;
    const cats = [...new Set(allSentences.map(s => s.cat))];
    cats.forEach(cat => {
        const count = allSentences.filter(s => s.cat === cat).length;
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = `${cat} (${count})`;
        builderCatSelect.appendChild(opt);
    });
}

function buildBuilderQueue() {
    const filtered = builderSelectedCat === 'all'
        ? allSentences
        : allSentences.filter(s => s.cat === builderSelectedCat);

    const uncompleted = filtered.filter(s => !completedSentences.has(s.id));
    builderQueue = uncompleted.length > 0 ? uncompleted : filtered;
    builderIndex = 0;
}

function updateBuilderStats() {
    const filtered = builderSelectedCat === 'all'
        ? allSentences
        : allSentences.filter(s => s.cat === builderSelectedCat);

    const doneCount = filtered.filter(s => completedSentences.has(s.id)).length;
    const total = filtered.length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

    builderStats.textContent = `Собрано: ${doneCount} / ${total}`;
    builderProgressFill.style.width = `${pct}%`;
}

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function renderSentence() {
    if (builderQueue.length === 0) return;
    const item = builderQueue[builderIndex];
    isSentenceChecked = false;
    selectedChips = [];

    builderCatTag.textContent = item.cat;
    builderRuText.textContent = item.ru;
    builderProgress.textContent = `Фраза: ${builderIndex + 1} / ${builderQueue.length}`;

    builderFeedback.classList.add('hidden');
    builderFeedback.classList.remove('wrong');
    builderCheckBtn.textContent = 'Проверить';
    builderClearBtn.disabled = false;

    const pool = [...item.words, ...(item.distractors || [])];
    bankChips = shuffleArray(pool).map((word, idx) => ({
        uid: idx,
        text: word,
        used: false
    }));

    renderChipsUI();
}

function renderChipsUI() {
    builderAnswerZone.innerHTML = '';
    if (selectedChips.length === 0) {
        builderAnswerZone.appendChild(builderPlaceholder);
    } else {
        selectedChips.forEach((chipObj, pos) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'word-chip answer-chip';
            btn.textContent = chipObj.text;
            btn.addEventListener('click', () => {
                if (isSentenceChecked) return;
                chipObj.used = false;
                selectedChips.splice(pos, 1);
                renderChipsUI();
            });
            builderAnswerZone.appendChild(btn);
        });
    }

    builderBank.innerHTML = '';
    bankChips.forEach(chipObj => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'word-chip' + (chipObj.used ? ' used' : '');
        btn.textContent = chipObj.text;
        btn.addEventListener('click', () => {
            if (isSentenceChecked || chipObj.used) return;
            speakArabic(chipObj.text);
            chipObj.used = true;
            selectedChips.push(chipObj);
            renderChipsUI();
        });
        builderBank.appendChild(btn);
    });
}

builderClearBtn.addEventListener('click', () => {
    if (isSentenceChecked) return;
    selectedChips.forEach(c => { c.used = false; });
    selectedChips = [];
    renderChipsUI();
});

builderCheckBtn.addEventListener('click', () => {
    const item = builderQueue[builderIndex];
    if (!item) return;

    if (isSentenceChecked) {
        builderIndex++;
        if (builderIndex >= builderQueue.length) {
            if (tg.showAlert) tg.showAlert('Отлично! Все фразы в этой теме пройдены.');
            buildBuilderQueue();
        }
        renderSentence();
        return;
    }

    if (selectedChips.length === 0) {
        if (tg.showAlert) tg.showAlert('Выберите хотя бы одно слово из списка ниже.');
        return;
    }

    const userWords = selectedChips.map(c => c.text);
    const isCorrect = userWords.length === item.words.length &&
        userWords.every((w, i) => w === item.words[i]);

    isSentenceChecked = true;
    builderClearBtn.disabled = true;
    builderFeedback.classList.remove('hidden');

    const fullArabic = item.words.join(' ');
    feedbackAr.textContent = fullArabic;
    feedbackTr.textContent = `[${item.tr}]`;

    if (isCorrect) {
        builderFeedback.classList.remove('wrong');
        feedbackStatus.textContent = '✅ Верно! Отличная сборка.';
        completedSentences.add(item.id);
        localStorage.setItem(SENTENCES_STORAGE_KEY, JSON.stringify([...completedSentences]));
        updateBuilderStats();
        builderCheckBtn.textContent = 'Следующая фраза →';
    } else {
        builderFeedback.classList.add('wrong');
        feedbackStatus.textContent = '❌ Есть ошибка. Посмотрите правильный порядок:';
        builderCheckBtn.textContent = 'Дальше →';
    }

    speakArabic(fullArabic);
});

builderSpeakBtn.addEventListener('click', () => {
    const item = builderQueue[builderIndex];
    if (item) speakArabic(item.words.join(' '));
});

builderCatSelect.addEventListener('change', (e) => {
    builderSelectedCat = e.target.value;
    buildBuilderQueue();
    updateBuilderStats();
    renderSentence();
});

builderResetBtn.addEventListener('click', () => {
    const msg = 'Сбросить прогресс собранных фраз?';
    if (tg.showConfirm) {
        tg.showConfirm(msg, (ok) => {
            if (ok) {
                completedSentences.clear();
                localStorage.setItem(SENTENCES_STORAGE_KEY, '[]');
                buildBuilderQueue();
                updateBuilderStats();
                renderSentence();
            }
        });
    } else if (confirm(msg)) {
        completedSentences.clear();
        localStorage.setItem(SENTENCES_STORAGE_KEY, '[]');
        buildBuilderQueue();
        updateBuilderStats();
        renderSentence();
    }
});

// Запуск обоих модулей
initCards();
initBuilder();
