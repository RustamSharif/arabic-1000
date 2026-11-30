const tg = window.Telegram.WebApp;
tg.expand();

const words = [
    { ar: "السَّلَامُ عَلَيْكُمْ", tr: "Ас-саляму алейкум", ru: "Мир вам (Здравствуйте)", cat: "Приветствие" },
    { ar: "كَيْفَ حَالُكَ؟", tr: "Кейфа халюк?", ru: "Как твои дела?", cat: "Приветствие" },
    { ar: "أَنَا بِخَيْرٍ، وَالْحَمْدُ لِلَّهِ", tr: "Ана би-хайр, валь-хамду лиллях", ru: "Я в порядке, хвала Аллаху", cat: "Приветствие" },
    { ar: "شُكْرًا جَزِيلًا", tr: "Шукран джазилян", ru: "Большое спасибо", cat: "Вежливость" },
    { ar: "عَفْوًا", tr: "Афван", ru: "Пожалуйста / Извините", cat: "Вежливость" },
    { ar: "نَعَمْ", tr: "Наам", ru: "Да", cat: "База" },
    { ar: "لَا", tr: "Ля", ru: "Нет", cat: "База" },
    { ar: "أُرِيدُ أَنْ أَشْرَبَ", tr: "Уриду ан ашраба", ru: "Я хочу пить", cat: "Глаголы и фразы" },
    { ar: "كَمْ السِّعْرُ؟", tr: "Кям ас-си'р?", ru: "Сколько стоит?", cat: "В магазине" },
    { ar: "لَا أَفْهَمُ", tr: "Ля афхаму", ru: "Я не понимаю", cat: "Общение" }
];

let queue = [...words];
let currentIndex = 0;

const card = document.getElementById('card');
const arabicText = document.getElementById('arabic-text');
const arabicTextBack = document.getElementById('arabic-text-back');
const transcriptionText = document.getElementById('transcription-text');
const translationText = document.getElementById('translation-text');
const categoryBadge = document.getElementById('category-badge');
const progressText = document.getElementById('progress-text');
const speakBtn = document.getElementById('speak-btn');

function renderCard() {
    card.classList.remove('flipped');
    const current = queue[currentIndex];
    
    setTimeout(() => {
        arabicText.textContent = current.ar;
        arabicTextBack.textContent = current.ar;
        transcriptionText.textContent = `[${current.tr}]`;
        translationText.textContent = current.ru;
        categoryBadge.textContent = current.cat;
        progressText.textContent = `${currentIndex + 1} / ${queue.length}`;
    }, 150);
}

card.addEventListener('click', (e) => {
    if (e.target === speakBtn) return;
    card.classList.toggle('flipped');
});

speakBtn.addEventListener('click', () => {
    const utterance = new SpeechSynthesisUtterance(queue[currentIndex].ar);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
});

document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const level = btn.dataset.level;
        const currentWord = queue[currentIndex];

        if (level === 'hard') {
            queue.splice(currentIndex + 3, 0, currentWord);
        } else if (level === 'medium') {
            queue.push(currentWord);
        }

        currentIndex++;
        if (currentIndex >= queue.length) {
            currentIndex = 0;
            tg.showAlert("Отлично! Вы прошли весь текущий список.");
        }
        renderCard();
    });
});

renderCard();
