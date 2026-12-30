export const modes = ["15s", "30s", "60s", "25 words", "50 words"];
const english =
  "the sound of small things can tell you where to go from here with all your heart morning light moves across this room as a bird takes flight over still water between blue hills clear shape and color soft quiet open door take time for each new idea every key has its own rhythm learn build change make design feel touch type space turn into something good keep moving forward hold down hand line note paper read walk green leaf forest stone river home summer warm wind near window after rain map road city bright place always different world never slow fast find long way back look sky tree first dream letter model work together".split(
    " ",
  );
const russian =
  "каждый день начинается с нового звука если открыть окно можно услышать как шумит ветер за окном по дороге домой свет отражается в воде тихо идут часы время город небо яркий лист осень лес море белый камень слово буква рука сердце шаг голос путь между нами всегда есть место для новых идей здесь или там большой маленький мир внутри вокруг тепло утро снова вместе когда вечер первый снег падает на землю мягкий цвет простой ответ вопрос нужно сделать свой выбор он она они мы рядом далеко через реку над полем где живут наши мечты краски вода весна дело".split(
    " ",
  );
export function passage(lang: string, n: number) {
  const words = lang === "EN" ? english : russian;
  return Array.from(
    { length: n },
    () => words[Math.floor(Math.random() * words.length)],
  ).join(" ");
}
const gap = "\0";
// Adds what was typed to the text so far, the way typing tests usually work:
// only the keys matter, not Caps Lock or the chosen layout; Space leaves an
// unfinished word, so a missed letter spoils one word and not all the rest; and
// a letter too many waits for Space. Skipped letters are kept as gaps.
export function advance(text: string, typed: string, next: string) {
  const marks: { at: number; ok: boolean }[] = [];
  let same = 0;
  while (same < next.length && typed[same] === next[same]) same++;
  if (same === next.length) {
    // Backspace into a skipped word returns to its last typed letter.
    let end = same;
    while (end && next[end - 1] === gap) end--;
    return { typed: next.slice(0, end), marks };
  }
  let out = typed.slice(0, same);
  for (const raw of next.slice(same)) {
    const at = out.length,
      want = text[at];
    if (!want) break;
    const ch = sameKey(raw, text);
    if (ch === " " && want !== " ") {
      // Nothing to leave yet: a second Space, or one before the first word.
      if (!at || text[at - 1] === " ") continue;
      const end = text.indexOf(" ", at);
      out +=
        end < 0 ? gap.repeat(text.length - at) : gap.repeat(end - at) + " ";
    } else if (ch === want || want !== " ") out += ch;
    marks.push({ at, ok: ch === want });
  }
  return { typed: out, marks };
}
export function metrics(
  correct: number,
  attempts: number,
  errors: number,
  seconds: number,
) {
  const rate = 12 / Math.max(seconds, 0.1);
  return {
    wpm: Math.round(correct * rate),
    rawWpm: Math.round(attempts * rate),
    accuracy: attempts
      ? Math.round((1000 * (attempts - errors)) / attempts) / 10
      : 100,
  };
}
export function consistency(values: number[]) {
  if (!values.length) return 0;
  const mean = values.reduce((a, b) => a + b) / values.length;
  return mean
    ? Math.round(
        Math.max(
          0,
          1 -
            Math.sqrt(
              values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length,
            ) /
              mean,
        ) * 100,
      )
    : 0;
}
const en = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const ru = "йцукенгшщзхъфывапролджэячсмитьбю";
// The letter this key gives in the alphabet of the text.
function sameKey(ch: string, text: string) {
  const c = ch.toLowerCase(),
    [from, to] = /[а-яё]/.test(text) ? [en, ru] : [ru, en];
  return from.includes(c) ? to[from.indexOf(c)] : c;
}
export function physical(ch: string) {
  if (ch === " ") return "Space";
  const c = ru.includes(ch) ? en[ru.indexOf(ch)] : ch;
  const special: Record<string, string> = {
    "[": "BracketLeft",
    "]": "BracketRight",
    ";": "Semicolon",
    "'": "Quote",
    ",": "Comma",
    ".": "Period",
  };
  return special[c] || "Key" + c.toUpperCase();
}
