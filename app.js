// Если хотите, чтобы при отправке открывался именно ваш бот в Telegram, вставьте ссылку в кавычки ниже (например: 'https://t.me/имя_вашего_бота'):
const BOT_SHARE_LINK = 'https://t.me/MyArabic1000_bot';

const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg && tg.expand) {
    try { tg.expand(); } catch (e) {}
}

function safeAlert(msg) {
    try {
        if (tg && typeof tg.showAlert === 'function') {
            tg.showAlert(msg);
            return;
        }
    } catch (e) {}
    alert(msg);
}

function safeConfirm(msg, callback) {
    try {
        if (tg && typeof tg.showConfirm === 'function') {
            tg.showConfirm(msg, callback);
            return;
        }
    } catch (e) {}
    callback(confirm(msg));
}

const STORAGE_KEY = 'arabic_1000_learned_ids';
const HARD_STORAGE_KEY = 'arabic_1000_hard_ids';
const SENTENCES_STORAGE_KEY = 'arabic_1000_sentences_done';
const VOICE_STORAGE_KEY = 'arabic_1000_voice_gender';
const SESSION_SIZE = 20;
const DICT_FILES = ['words.json', 'level3.json', 'level4.json'];

// --- ПЕРЕМЕННЫЕ КАРТОЧЕК ---
let allWords = [];
let wordAudioMap = new Map();
let learnedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
let hardIds = new Set(JSON.parse(localStorage.getItem(HARD_STORAGE_KEY) || '[]'));
let voiceGender = localStorage.getItem(VOICE_STORAGE_KEY) || 'm';
let queue = [];
let currentIndex = 0;
let selectedLevel = 1;
let selectedCategory = 'all';
let isReverse = false;
let isShuffled = false;
let isHardMode = false;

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
const shuffleBtn = document.getElementById('shuffle-btn');
const voiceBtn = document.getElementById('voice-btn');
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
const builderVoiceBtn = document.getElementById('builder-voice-btn');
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
const builderSpeakSlowBtn = document.getElementById('builder-speak-slow-btn');
const builderClearBtn = document.getElementById('builder-clear-btn');
const builderCheckBtn = document.getElementById('builder-check-btn');

// --- ПЕРЕМЕННЫЕ ЭКРАНА СТАТИСТИКИ И ТРУДНЫХ СЛОВ ---
const totalWordsStat = document.getElementById('total-words-stat');
const totalWordsFill = document.getElementById('total-words-fill');
const totalSentencesStat = document.getElementById('total-sentences-stat');
const totalSentencesFill = document.getElementById('total-sentences-fill');
const levelsSummaryBox = document.getElementById('levels-summary-box');
const hardWordsCount = document.getElementById('hard-words-count');
const hardNavBadge = document.getElementById('hard-nav-badge');
const hardWordsList = document.getElementById('hard-words-list');
const clearHardBtn = document.getElementById('clear-hard-btn');
const practiceHardBtn = document.getElementById('practice-hard-btn');
const shareAppBtn = document.getElementById('share-app-btn');

// --- КНОПКА ПОДЕЛИТЬСЯ ---
if (shareAppBtn) {
    shareAppBtn.addEventListener('click', () => {
        const shareUrl = BOT_SHARE_LINK.trim() || (window.location.origin + window.location.pathname);
        const shareText = 'Учу арабский язык в удобном тренажёре: 1000 слов с озвучкой и конструктор фраз!';
        const tgShareLink = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;

        if (tg && typeof tg.openTelegramLink === 'function') {
            try {
                tg.openTelegramLink(tgShareLink);
                return;
            } catch (e) {}
        }

        if (navigator.share) {
            navigator.share({
                title: 'Арабский минимум',
                text: shareText,
                url: shareUrl
            }).catch(() => {});
            return;
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(`${shareText} ${shareUrl}`)
                .then(() => safeAlert('Ссылка скопирована в буфер обмена!'))
                .catch(() => safeAlert(`Ссылка на приложение: ${shareUrl}`));
        } else {
            safeAlert(`Ссылка на приложение: ${shareUrl}`);
        }
    });
}

// --- ОЗВУЧКА: ЛОКАЛЬНЫЕ MP3 (М/Ж) + РЕЗЕРВНЫЙ TTS ---
let currentAudio = null;

function updateVoiceButtons() {
    const icon = voiceGender === 'm' ? '👨' : '👩';
    const label = voiceGender === 'm' ? 'Голос: мужской' : 'Голос: женский';
    if (voiceBtn) {
        voiceBtn.textContent = icon;
        voiceBtn.title = label;
    }
    if (builderVoiceBtn) {
        builderVoiceBtn.textContent = icon;
        builderVoiceBtn.title = label;
    }
}

function toggleVoice() {
    voiceGender = voiceGender === 'm' ? 'f' : 'm';
    localStorage.setItem(VOICE_STORAGE_KEY, voiceGender);
    updateVoiceButtons();
}

if (voiceBtn) voiceBtn.addEventListener('click', toggleVoice);
if (builderVoiceBtn) builderVoiceBtn.addEventListener('click', toggleVoice);
updateVoiceButtons();

function stopCurrentAudio() {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.onerror = null;
        currentAudio.onloadedmetadata = null;
        currentAudio = null;
    }
    try {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
    } catch (e) {}
}

function playFallbackTTS(text, rate = 1.0) {
    try {
        stopCurrentAudio();
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar&q=${encodeURIComponent(text)}`;
        const audio = new Audio(url);
        audio.playbackRate = rate;
        audio.onloadedmetadata = () => { audio.playbackRate = rate; };
        currentAudio = audio;
        audio.play().catch(() => {});
    } catch (e) {}
}

function speakArabic(text, explicitKey = null, rate = 1.0) {
    if (!text) return;
    stopCurrentAudio();

    const audioKey = explicitKey || wordAudioMap.get(text.trim()) || null;
    if (audioKey) {
        try {
            const localUrl = `audio/${voiceGender}/${audioKey}.mp3`;
            const audio = new Audio(localUrl);
            audio.playbackRate = rate;
            audio.onloadedmetadata = () => { audio.playbackRate = rate; };
            audio.onerror = () => playFallbackTTS(text, rate);
            currentAudio = audio;
            audio.play().catch(() => playFallbackTTS(text, rate));
            return;
        } catch (e) {}
    }

    playFallbackTTS(text, rate);
}

function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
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

function switchTab(targetId) {
    document.querySelectorAll('.nav-tab').forEach(t => {
        t.classList.toggle('active', t.dataset.target === targetId);
    });
    document.querySelectorAll('.view-section').forEach(sec => {
        sec.classList.toggle('hidden', sec.id !== targetId);
    });
    if (targetId === 'stats-view') {
        renderStatsView();
    }
}

document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.target));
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

    wordAudioMap.clear();
    allWords.forEach(w => {
        if (w.ar) wordAudioMap.set(w.ar.trim(), `w_${w.id}`);
    });

    updateLevelTabsState();
    populateCategories();
    buildQueue();
    updateStats();
    renderCard();
    updateHardBadge();
}

function getLevelWords(lvl = selectedLevel) {
    return allWords.filter(w => (w.level || 1) === lvl);
}

function updateLevelTabsState() {
    levelTabs.forEach(tab => {
        const lvl = Number(tab.dataset.level);
        const hasWords = allWords.some(w => (w.level || 1) === lvl);
        tab.classList.toggle('locked', !hasWords);
        tab.classList.toggle('active', !isHardMode && lvl === selectedLevel);
    });
}

function populateCategories() {
    const levelWords = getLevelWords();
    categorySelect.innerHTML = `<option value="all">Все темы уровня (${levelWords.length})</option>`;
    if (hardIds.size > 0) {
        const hardOpt = document.createElement('option');
        hardOpt.value = '__hard__';
        hardOpt.textContent = `🔥 Трудные слова (${hardIds.size})`;
        categorySelect.appendChild(hardOpt);
    }
    const categories = [...new Set(levelWords.map(w => w.cat))];
    categories.forEach(cat => {
        const count = levelWords.filter(w => w.cat === cat).length;
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = `${cat} (${count})`;
        categorySelect.appendChild(option);
    });
    selectedCategory = isHardMode ? '__hard__' : 'all';
    categorySelect.value = selectedCategory;
}

function buildQueue() {
    let sourcePool = [];
    if (selectedCategory === '__hard__') {
        isHardMode = true;
        sourcePool = allWords.filter(w => hardIds.has(w.id));
        if (sourcePool.length === 0) {
            isHardMode = false;
            selectedCategory = 'all';
            populateCategories();
            return buildQueue();
        }
    } else {
        isHardMode = false;
        const levelWords = getLevelWords();
        const filtered = selectedCategory === 'all'
            ? levelWords
            : levelWords.filter(w => w.cat === selectedCategory);
        const unlearned = filtered.filter(w => !learnedIds.has(w.id));
        sourcePool = unlearned.length > 0 ? unlearned : filtered;
    }

    updateLevelTabsState();
    const orderedPool = isShuffled ? shuffleArray(sourcePool) : sourcePool;
    queue = orderedPool.slice(0, SESSION_SIZE);
    currentIndex = 0;
}

function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...learnedIds]));
    localStorage.setItem(HARD_STORAGE_KEY, JSON.stringify([...hardIds]));
    updateStats();
    updateHardBadge();
}

function updateHardBadge() {
    const count = hardIds.size;
    hardNavBadge.textContent = count;
    hardNavBadge.classList.toggle('hidden', count === 0);
}

function updateStats() {
    if (isHardMode) {
        learnedStats.textContent = `Трудных слов: ${hardIds.size}`;
        progressFill.style.width = hardIds.size === 0 ? '100%' : '0%';
        return;
    }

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
        const tagPrefix = isHardMode ? '🔥 ' : '';
        cardCatTag.textContent = tagPrefix + current.cat;
        cardCatTagBack.textContent = tagPrefix + current.cat;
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
            safeAlert('Слова для этого уровня скоро появятся!');
            return;
        }
        isHardMode = false;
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

speakBtnFront.addEventListener('click', () => {
    const w = queue[currentIndex];
    if (w) speakArabic(w.ar, `w_${w.id}`);
});

speakBtnBack.addEventListener('click', () => {
    const w = queue[currentIndex];
    if (w) speakArabic(w.ar, `w_${w.id}`);
});

shuffleBtn.addEventListener('click', () => {
    isShuffled = !isShuffled;
    shuffleBtn.classList.toggle('active', isShuffled);
    buildQueue();
    renderCard();
});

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
    safeConfirm('Сбросить весь прогресс изученных и трудных слов?', (confirmed) => {
        if (confirmed) {
            learnedIds.clear();
            hardIds.clear();
            isHardMode = false;
            saveProgress();
            populateCategories();
            buildQueue();
            renderCard();
        }
    });
});

document.querySelectorAll('#cards-view .btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const level = btn.dataset.level;
        const currentWord = queue[currentIndex];

        if (level === 'easy') {
            learnedIds.add(currentWord.id);
            hardIds.delete(currentWord.id);
            saveProgress();
        } else if (level === 'hard') {
            learnedIds.delete(currentWord.id);
            hardIds.add(currentWord.id);
            saveProgress();
            queue.splice(currentIndex + 3, 0, currentWord);
        } else if (level === 'medium') {
            queue.push(currentWord);
        }

        currentIndex++;
        if (currentIndex >= queue.length) {
            if (isHardMode && hardIds.size === 0) {
                safeAlert('Отлично! Все трудные слова проработаны.');
                isHardMode = false;
                populateCategories();
            } else {
                safeAlert('Урок завершен! Начинаем следующую порцию слов.');
            }
            buildQueue();
            updateStats();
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
            safeAlert('Отлично! Все фразы в этой теме пройдены.');
            buildBuilderQueue();
        }
        renderSentence();
        return;
    }

    if (selectedChips.length === 0) {
        safeAlert('Выберите хотя бы одно слово из списка ниже.');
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

    speakArabic(fullArabic, `s_${item.id}`, 1.0);
});

builderSpeakBtn.addEventListener('click', () => {
    const item = builderQueue[builderIndex];
    if (item) speakArabic(item.words.join(' '), `s_${item.id}`, 1.0);
});

if (builderSpeakSlowBtn) {
    builderSpeakSlowBtn.addEventListener('click', () => {
        const item = builderQueue[builderIndex];
        if (item) speakArabic(item.words.join(' '), `s_${item.id}`, 0.75);
    });
}

builderCatSelect.addEventListener('change', (e) => {
    builderSelectedCat = e.target.value;
    buildBuilderQueue();
    updateBuilderStats();
    renderSentence();
});

builderResetBtn.addEventListener('click', () => {
    safeConfirm('Сбросить прогресс собранных фраз?', (ok) => {
        if (ok) {
            completedSentences.clear();
            localStorage.setItem(SENTENCES_STORAGE_KEY, '[]');
            buildBuilderQueue();
            updateBuilderStats();
            renderSentence();
        }
    });
});

// --- ЛОГИКА ЭКРАНА СТАТИСТИКИ И ТРУДНЫХ СЛОВ ---
function renderStatsView() {
    const totalWords = allWords.length || 1000;
    const learnedWordsCount = allWords.filter(w => learnedIds.has(w.id)).length;
    const wordsPct = Math.round((learnedWordsCount / totalWords) * 100);

    totalWordsStat.textContent = `${learnedWordsCount} / ${totalWords}`;
    totalWordsFill.style.width = `${wordsPct}%`;

    const totalSentences = allSentences.length || 150;
    const doneSentencesCount = allSentences.filter(s => completedSentences.has(s.id)).length;
    const sentPct = Math.round((doneSentencesCount / totalSentences) * 100);

    totalSentencesStat.textContent = `${doneSentencesCount} / ${totalSentences}`;
    totalSentencesFill.style.width = `${sentPct}%`;

    const levelNames = [
        { lvl: 1, name: 'Старт (البِدَايَة)' },
        { lvl: 2, name: 'База (الأَسَاس)' },
        { lvl: 3, name: 'Уверенный (التَّقَدُّم)' },
        { lvl: 4, name: 'Свободный (الطَّلَاقَة)' }
    ];

    levelsSummaryBox.innerHTML = '';
    levelNames.forEach(info => {
        const lvlWords = getLevelWords(info.lvl);
        const total = lvlWords.length;
        const done = lvlWords.filter(w => learnedIds.has(w.id)).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        const row = document.createElement('div');
        row.className = 'lvl-stat-row';
        row.innerHTML = `
            <div class="lvl-stat-top">
                <span>${info.name}</span>
                <span>${done} / ${total} (${pct}%)</span>
            </div>
            <div class="progress-track mini-track">
                <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
        `;
        levelsSummaryBox.appendChild(row);
    });

    const hardList = allWords.filter(w => hardIds.has(w.id));
    hardWordsCount.textContent = hardList.length;
    practiceHardBtn.disabled = hardList.length === 0;
    if (clearHardBtn) clearHardBtn.disabled = hardList.length === 0;

    hardWordsList.innerHTML = '';
    if (hardList.length === 0) {
        hardWordsList.innerHTML = '<div class="empty-hard-msg">Пока нет трудных слов — отличная работа!</div>';
    } else {
        hardList.forEach(w => {
            const item = document.createElement('div');
            item.className = 'hard-item';
            item.innerHTML = `
                <div>
                    <div class="hard-item-ru">${w.ru}</div>
                    <div class="hard-item-tr">[${w.tr}]</div>
                </div>
                <div class="hard-item-right">
                    <span class="hard-item-ar" dir="rtl">${w.ar}</span>
                    <button type="button" class="mini-speak-btn" title="Озвучить">🔊</button>
                </div>
            `;
            item.querySelector('.mini-speak-btn').addEventListener('click', () => speakArabic(w.ar, `w_${w.id}`));
            hardWordsList.appendChild(item);
        });
    }
}

if (clearHardBtn) {
    clearHardBtn.addEventListener('click', () => {
        if (hardIds.size === 0) return;
        safeConfirm('Очистить весь список трудных слов? (Выученные слова сохранятся)', (confirmed) => {
            if (confirmed) {
                hardIds.clear();
                if (isHardMode) {
                    isHardMode = false;
                    selectedCategory = 'all';
                }
                saveProgress();
                populateCategories();
                buildQueue();
                updateStats();
                renderCard();
                renderStatsView();
            }
        });
    });
}

practiceHardBtn.addEventListener('click', () => {
    if (hardIds.size === 0) return;
    isHardMode = true;
    populateCategories();
    buildQueue();
    updateStats();
    renderCard();
    switchTab('cards-view');
});

// Запуск
initCards();
initBuilder();
