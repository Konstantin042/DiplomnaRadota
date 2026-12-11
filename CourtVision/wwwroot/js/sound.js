// Звукови ефекти: клик на бутоните, тиктакане при спин, звук за верен и грешен отговор.
// Звуците се правят с Web Audio API, без аудио файлове. Изключват се от зъбното колело.
"use strict";

CV.sound = (() => {
    let ctx = null;

    // Аудиото тръгва чак след първия клик (така е правилото на браузърите)
    const audio = () => {
        if (!ctx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            ctx = new Ctx();
        }
        if (ctx.state === "suspended") ctx.resume();
        return ctx;
    };

    const enabled = () => SET.sound !== false;

    // Един тон: честота, продължителност, вид вълна, сила; "to" плъзга честотата, "at" го забавя
    function tone(freq, dur, { type = "sine", vol = 0.12, at = 0, to = 0, lowpass = 0 } = {}) {
        const c = audio();
        if (!c) return;
        const t = c.currentTime + at;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        let last = osc;
        if (lowpass) {
            const filter = c.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.value = lowpass;
            osc.connect(filter);
            last = filter;
        }
        last.connect(gain).connect(c.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
    }

    const sounds = {
        click: () => tone(900, 0.05, { type: "triangle", vol: 0.07, to: 620 }),
        tick: () => tone(1900, 0.025, { type: "square", vol: 0.025, lowpass: 3000 }),
        stop: () => tone(660, 0.14, { type: "triangle", vol: 0.12 }),
        correct: () => { tone(784, 0.14, { type: "triangle", vol: 0.13 }); tone(1175, 0.24, { type: "triangle", vol: 0.13, at: 0.1 }); },
        wrong: () => { tone(220, 0.18, { type: "sawtooth", vol: 0.08, to: 165, lowpass: 900 }); tone(165, 0.3, { type: "sawtooth", vol: 0.08, at: 0.13, to: 110, lowpass: 900 }); },
        win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.26, { type: "triangle", vol: 0.11, at: i * 0.09 })),
    };

    return {
        play(name) { if (enabled() && sounds[name]) sounds[name](); },
    };
})();

// Клик на всеки бутон и връзка от менюто (pointerdown, за да се чуе и преди смяна на страницата)
document.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const el = e.target.closest("button, a[href], [role=button], summary");
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
    CV.sound.play("click");
});

// Спин в 82-0 и Build-a-Player: тиктакане докато се въртят барабаните и звук при спиране
CV.before.push((form, btn) => {
    if (!btn || !btn.hasAttribute("data-spin")) return 0;
    if (CV.reduce) { CV.sound.play("stop"); return 0; }
    const timer = setInterval(() => CV.sound.play("tick"), 80);
    setTimeout(() => { clearInterval(timer); CV.sound.play("stop"); }, 1000);
    return 0;
});

// Колко опита има в Guess the Player преди изпращането (за да познаем грешен опит)
let guessRows = 0;
const countGuessRows = root => root.querySelectorAll(".gp-table tbody tr:not(.empty)").length;
CV.before.push(form => { guessRows = countGuessRows(form); return 0; });

// Верен или грешен отговор: гледаме какво е върнал сървърът
CV.after.push((root, btn) => {
    const action = btn ? btn.getAttribute("formaction") || "" : "";
    if (action === "/HigherLower/Guess") CV.sound.play(root.querySelector(".hl--ok") ? "correct" : "wrong");
    else if (action === "/Quiz/Answer") CV.sound.play(root.querySelector(".fb.bad") ? "wrong" : "correct");
    else if (action === "/Guess/Try" || action === "/Guess/RandomPlay") {
        if (root.querySelector(".gp--won")) CV.sound.play("win");
        else if (countGuessRows(root) > guessRows) CV.sound.play("wrong");
    }
});
