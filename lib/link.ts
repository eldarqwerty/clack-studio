import { Config, configSchema } from "./board";
// Links carry only what differs from this design, which keeps them short.
// Never edit it: links that people have already sent depend on every value.
const base = {
  cap: "ABS Plastic",
  profile: "Cherry",
  font: "Classic",
  language: "English",
  fontSize: 1,
  position: "Top left",
  inks: {},
  spaceText: "CLACK",
  spaceFont: "Bold",
  lcd: false,
  face: "Pixel Cat",
  displayColor: "#ff752e",
  luminance: 0.95,
  displayText: "CLACK",
  knob: false,
  metal: "Silver",
  shell: "#e6e2d8",
  main: "#f8f5eb",
  mods: "#aaa9a4",
  accent: "#ff5216",
  space: "#f8f5eb",
  enter: "#ff5216",
  esc: "#ff5216",
  legend: "#252521",
  logo: "#252521",
  bg: "#eeede8",
  finish: "Matte Plastic",
  plate: "Aluminum",
  quality: "Premium",
  switch: "Creamy Yellow",
  size: "75%",
  tone: "Stock",
  light: "Off",
  led: "#ff5914",
  brightness: 0.65,
  speed: 1,
  labels: true,
  mark: true,
  paint: {},
};
export const nameLimit = 48;
// Uploaded images are too large for a link, so they are left out.
export function pack(c: Config) {
  const changed = Object.entries(c).filter(
    ([key, value]) =>
      key !== "art" &&
      value !== undefined &&
      JSON.stringify(value) !== JSON.stringify(base[key as keyof typeof base]),
  );
  return btoa(
    String.fromCharCode(
      ...new TextEncoder().encode(JSON.stringify(Object.fromEntries(changed))),
    ),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
export function unpack(text: string): Config {
  const bytes = Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    (ch) => ch.charCodeAt(0),
  );
  const { art: _, ...changed } = JSON.parse(new TextDecoder().decode(bytes));
  void _;
  return configSchema.parse({ ...base, ...changed });
}
export function readDesign(text: unknown) {
  if (typeof text !== "string" || text.length > 12000) return;
  try {
    return unpack(text);
  } catch {}
}
export const readName = (text: unknown) =>
  typeof text === "string" ? text.trim().slice(0, nameLimit) : "";
export const designPath = (c: Config, name: string) =>
  "/studio?" + new URLSearchParams({ d: pack(c), n: name.slice(0, nameLimit) });
