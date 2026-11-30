const tg = window.Telegram.WebApp;
tg.expand();

const STORAGE_KEY = 'arabic_1000_learned_ids';

let allWords = [];
let learnedIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
let queue = [];
let currentIndex = 0;
let selectedCategory = 'all';

const card = document.getElementById('card');
const arabicText = document.getElementById('arabic-text');
const arabicTextBack = document.getElementById('arabic-text-back');
const transcriptionText = document.getElementById('transcription-text');
const translationText = document.getElementById('translation-text');
const cardCatTag = document.getElementById('card-cat-tag');
const cardCatTagBack = document.getElementById('card-cat-tag-back');
const progressText = document.getElementById('progress-text');
const learnedStats = document.getElementById('learned-stats');
const progressFill = document.getElementById('progress-fill');
const categorySelect = document.getElementById('category-select');
const resetBtn = document.getElementById('reset-btn');
const speakBtn = document.getElementById('speak-btn');

async function initApp() {
    try {
        const response = await fetch('words.json?v=' + Date.now());
        allWords = await response.json();
        populateCategories();
        buildQueue();
        updateStats();
        renderCard();
    } catch (error) {
        translationText.textContent = 'Ошибка загрузки словаря';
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
    queue = unlearned.length > 0 ? [...unlearned] : [...filtered];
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
        arabicText.textContent = current.ar;
        arabicTextBack.textContent = current.ar;
        transcriptionText.textContent = `[${current.tr}]`;
        translationText.textContent = current.ru;
        cardCatTag.textContent = current.cat;
        cardCatTagBack.textContent = current.cat;
        progressText.textContent = `${currentIndex + 1} / ${queue.length}`;
    }, 150);
}

card.addEventListener('click', (e) => {
    if (e.target === speakBtn) return;
    card.classList.toggle('flipped');
});

speakBtn.addEventListener('click', () => {
    if (!queue[currentIndex]) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(queue[currentIndex].ar);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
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
            const msg = 'Вы прошли все карточки в этой теме! Начинаем повторение.';
            if (tg.showAlert) {
                tg.showAlert(msg);
            }
            buildQueue();
        }
        renderCard();
    });
});

initApp();
