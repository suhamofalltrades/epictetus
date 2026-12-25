const names = [
  "background",
  "sidebar",
  "surface",
  "foreground",
  "muted",
  "border",
  "accent",
  "onAccent",
  "hover",
  "danger",
];
export type Palette = Record<string, string>;
function palette(colors: string): Palette {
  const values = colors.split(" ");
  return Object.fromEntries(names.map((k, i) => [k, "#" + values[i]]));
}
export const themes: Record<string, Palette> = {
  Neutral: palette(
    "fdfdfc f4f5f3 ffffff 202421 626963 dfe3de 20644e ffffff e8ede9 a23133",
  ),
  "Catppuccin Mocha": palette(
    "1e1e2e 181825 313244 cdd6f4 bac2de 45475a cba6f7 11111b 45475a f38ba8",
  ),
  "Catppuccin Latte": palette(
    "eff1f5 e6e9ef ffffff 4c4f69 5c5f77 bcc0cc 6d26c7 ffffff dce0e8 d20f39",
  ),
  "Tokyo Night": palette(
    "1a1b26 16161e 24283b c0caf5 a9b1d6 414868 7aa2f7 15161e 292e42 f7768e",
  ),
  Nord: palette(
    "2e3440 272d38 3b4252 eceff4 d8dee9 4c566a 88c0d0 2e3440 434c5e ffa8af",
  ),
  Dracula: palette(
    "282a36 21222c 343746 f8f8f2 c2c7e1 505368 bd93f9 282a36 44475a ff8787",
  ),
  "Gruvbox Dark": palette(
    "282828 1d2021 32302f ebdbb2 c8b994 504945 b8bb26 1d2021 3c3836 fb8075",
  ),
};
export function parsePalette(value: string): Palette {
  const data = JSON.parse(value);
  if (
    !names.every(
      (k) => typeof data?.[k] === "string" && /^#[0-9a-f]{6}$/i.test(data[k]),
    )
  )
    throw Error(
      "Expected a six-digit hex color for each theme token. Export a theme for an example.",
    );
  return Object.fromEntries(names.map((k) => [k, data[k]]));
}
export function paint(p: Palette) {
  for (const name of names)
    document.documentElement.style.setProperty("--" + name, p[name]);
}
