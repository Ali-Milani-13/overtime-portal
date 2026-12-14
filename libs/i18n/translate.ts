import type { Lang } from "./messages";
import { phrases } from "./phrases";

const cache = new Map<string, string>();

const MONTHS: Record<string, { ru: string; uk: string }> = {
  January: { ru: "январь", uk: "січень" },
  February: { ru: "февраль", uk: "лютий" },
  March: { ru: "март", uk: "березень" },
  April: { ru: "апрель", uk: "квітень" },
  May: { ru: "май", uk: "травень" },
  June: { ru: "июнь", uk: "червень" },
  July: { ru: "июль", uk: "липень" },
  August: { ru: "август", uk: "серпень" },
  September: { ru: "сентябрь", uk: "вересень" },
  October: { ru: "октябрь", uk: "жовтень" },
  November: { ru: "ноябрь", uk: "листопад" },
  December: { ru: "декабрь", uk: "грудень" },
};

function translateCore(core: string, lang: "ru" | "uk"): string {
  const exact = phrases[core];
  if (exact) return exact[lang];

  let matched = core.match(/^Showing\s+(\S+)\s*[–—-]\s*(\S+)\s+of\s+(\S+)$/);
  if (matched) {
    return lang === "ru"
      ? `Показано ${matched[1]}–${matched[2]} из ${matched[3]}`
      : `Показано ${matched[1]}–${matched[2]} з ${matched[3]}`;
  }

  matched = core.match(/^Page\s+(\S+)\s+of\s+(\S+)$/);
  if (matched) {
    return lang === "ru"
      ? `Страница ${matched[1]} из ${matched[2]}`
      : `Сторінка ${matched[1]} з ${matched[2]}`;
  }

  matched = core.match(/^(\S+)\s+per page$/);
  if (matched) {
    return lang === "ru" ? `${matched[1]} на странице` : `${matched[1]} на сторінці`;
  }

  matched = core.match(/^(\S+)\s+selected$/);
  if (matched) {
    return lang === "ru" ? `Выбрано: ${matched[1]}` : `Вибрано: ${matched[1]}`;
  }

  matched = core.match(/^(\S+)\s+units selected$/);
  if (matched) {
    return lang === "ru"
      ? `Выбрано подразделений: ${matched[1]}`
      : `Вибрано підрозділів: ${matched[1]}`;
  }

  matched = core.match(/^Saving\s+(\S+)\s+of\s+(\S+)\.\.\.$/);
  if (matched) {
    return lang === "ru"
      ? `Сохранение ${matched[1]} из ${matched[2]}...`
      : `Збереження ${matched[1]} з ${matched[2]}...`;
  }

  matched = core.match(/^([\d][\d\s.,]*)\s+hours$/);
  if (matched) {
    return lang === "ru" ? `${matched[1]} ч` : `${matched[1]} год`;
  }

  matched = core.match(/^Requests in (.+)$/);
  if (matched) {
    const when = translateCore(matched[1], lang);
    return lang === "ru" ? `Заявки за ${when}` : `Заявки за ${when}`;
  }

  matched = core.match(/^Support tickets \((.+) open\)$/);
  if (matched) {
    return lang === "ru"
      ? `Обращения (${matched[1]} открыто)`
      : `Звернення (${matched[1]} відкрито)`;
  }

  matched = core.match(/^At least (\S+) characters\. The new password and its confirmation must match\.$/);
  if (matched) {
    return lang === "ru"
      ? `Не менее ${matched[1]} символов. Новый пароль и подтверждение должны совпадать.`
      : `Щонайменше ${matched[1]} символів. Новий пароль і підтвердження мають збігатися.`;
  }

  matched = core.match(/^Enter your current password\. The new password must be between (\S+) and (\S+) characters\.$/);
  if (matched) {
    return lang === "ru"
      ? `Введите текущий пароль. Новый пароль должен быть от ${matched[1]} до ${matched[2]} символов.`
      : `Введіть поточний пароль. Новий пароль має бути від ${matched[1]} до ${matched[2]} символів.`;
  }

  matched = core.match(/^(Submit overtime for|Edit overtime) (.+)$/);
  if (matched && phrases[matched[1]]) {
    return `${phrases[matched[1]][lang]} ${translateCore(matched[2], lang)}`;
  }

  matched = core.match(/^Excel export ready for\s+(\S+)\s+people\.$/);
  if (matched) {
    return lang === "ru"
      ? `Экспорт Excel готов: ${matched[1]} чел.`
      : `Експорт Excel готовий: ${matched[1]} ос.`;
  }

  matched = core.match(/^((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})$/);
  if (matched) {
    return core.replace(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/,
      (month) => MONTHS[month][lang]
    );
  }

  matched = core.match(/^(Search|Select)\s+(.+)$/);
  if (matched && phrases[matched[1]]) {
    const rest = translateCore(matched[2], lang);
    if (rest !== matched[2]) return `${phrases[matched[1]][lang]} ${rest}`;
  }

  const dash = core.split(/\s+[—–]\s+/);
  if (dash.length === 2) {
    const left = translateCore(dash[0], lang);
    const right = translateCore(dash[1], lang);
    if (left !== dash[0] || right !== dash[1]) return `${left} — ${right}`;
  }

  const colon = core.indexOf(": ");
  if (colon > 0) {
    const leftRaw = core.slice(0, colon);
    const rightRaw = core.slice(colon + 2);
    const left = phrases[leftRaw] ? phrases[leftRaw][lang] : translateCore(leftRaw, lang);
    const right = translateCore(rightRaw, lang);
    if (left !== leftRaw || right !== rightRaw) {
      if (phrases[leftRaw] || left !== leftRaw || phrases[rightRaw] || MONTHS_RE.test(rightRaw)) {
        return `${left}: ${right}`;
      }
    }
  }

  if (core.endsWith(":")) {
    const bare = core.slice(0, -1);
    if (phrases[bare]) return `${phrases[bare][lang]}:`;
  }

  return core;
}

const MONTHS_RE = /^(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{4})?$/;

export function translatePhrase(input: string, lang: Lang): string {
  if (!input || lang === "en") return input;
  const key = `${lang}\0${input}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const wrapped = input.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!wrapped) return input;
  const [, lead, core, trail] = wrapped;
  const translated = core ? lead + translateCore(core, lang) + trail : input;
  cache.set(key, translated);
  return translated;
}

export function canTranslate(text: string): boolean {
  if (text.trim().length < 2) return false;
  return translatePhrase(text, "ru") !== text || translatePhrase(text, "uk") !== text;
}
