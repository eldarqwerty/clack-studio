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
