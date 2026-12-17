export type FestiveTheme = {
  id: string;
  name: string;
  group: "festival" | "occasion";
  /** When it's usually celebrated, shown to the admin. */
  season: string;
  /** 1-12; used to suggest themes that are in season. */
  months: number[];
  emoji: string;
  primary: string;
  accent: string;
  /** Two soft colours for the header and greeting gradients. */
  tints: [string, string];
  greeting: string;
  subline: string;
  /** Falling decorations; kept to emoji so nothing needs to be downloaded. */
  particles: string[];
  /** Garland hung along the top of the header. */
  decor: FestiveDecor;
  /** Colours for lights, flags and flowers; defaults to the theme colours. */
  palette?: string[];
  /** Realistic animated effects that keep running while the theme is on. */
  scene: FestiveScene[];
  /** One-time welcome effect when a customer opens the store. */
  burst: FestiveScene;
};

export type FestiveScene =
  | "fireworks"
  | "snow"
  | "rain"
  | "petals"
  | "marigold"
  | "leaves"
  | "confetti"
  | "gulal"
  | "lanterns"
  | "embers"
  | "hearts"
  | "balloons"
  | "kites"
  | "sparkles"
  | "bats";

export const SCENE_LABEL: Record<FestiveScene, string> = {
  fireworks: "fireworks",
  snow: "snowfall",
  rain: "rain",
  petals: "flower petals",
  marigold: "marigold petals",
  leaves: "falling leaves",
  confetti: "confetti",
  gulal: "colour powder",
  lanterns: "sky lanterns",
  embers: "glowing embers",
  hearts: "floating hearts",
  balloons: "balloons",
  kites: "kites",
  sparkles: "sparkles",
  bats: "bats",
};

export type FestiveDecor = "lights" | "toran" | "bunting" | "hearts" | "lanterns";

const RAINBOW = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899"];
const TRICOLOUR = ["#ff9933", "#ffffff", "#138808"];
const MARIGOLD = ["#f97316", "#facc15", "#ea580c"];

export const FESTIVE_THEMES: FestiveTheme[] = [
  // Festivals
  { id: "diwali", name: "Diwali", group: "festival", season: "Oct – Nov", months: [10, 11], emoji: "🪔", primary: "#c2410c", accent: "#f59e0b", tints: ["#fde68a", "#fdba74"], greeting: "Happy Diwali", subline: "Light up every home with handmade gifts", particles: ["🪔", "✨", "🎆", "🌟"], decor: "toran", palette: MARIGOLD, scene: ["fireworks", "embers"], burst: "fireworks" },
  { id: "dhanteras", name: "Dhanteras", group: "festival", season: "Oct – Nov", months: [10, 11], emoji: "🪙", primary: "#a16207", accent: "#facc15", tints: ["#fef08a", "#fde68a"], greeting: "Happy Dhanteras", subline: "Bring home something precious today", particles: ["🪙", "✨", "🪔"], decor: "lights", palette: ["#facc15", "#f59e0b", "#fde047"], scene: ["sparkles", "embers"], burst: "fireworks" },
  { id: "bhai-dooj", name: "Bhai Dooj", group: "festival", season: "Oct – Nov", months: [10, 11], emoji: "🎁", primary: "#be185d", accent: "#f59e0b", tints: ["#fbcfe8", "#fde68a"], greeting: "Happy Bhai Dooj", subline: "Gifts that celebrate the sibling bond", particles: ["🎁", "🪔", "✨"], decor: "toran", palette: MARIGOLD, scene: ["marigold", "sparkles"], burst: "marigold" },
  { id: "christmas", name: "Christmas", group: "festival", season: "December", months: [12], emoji: "🎄", primary: "#b91c1c", accent: "#15803d", tints: ["#fecaca", "#bbf7d0"], greeting: "Merry Christmas", subline: "Wrap up the season with handmade love", particles: ["❄️", "🎄", "⭐", "🎁"], decor: "lights", palette: ["#ef4444", "#22c55e", "#facc15", "#3b82f6"], scene: ["snow"], burst: "snow" },
  { id: "new-year", name: "New Year", group: "festival", season: "Dec 31 – Jan 1", months: [12, 1], emoji: "🎉", primary: "#4338ca", accent: "#eab308", tints: ["#c7d2fe", "#fde68a"], greeting: "Happy New Year", subline: "Start the year with something special", particles: ["🎉", "🎊", "✨", "🥂"], decor: "lights", palette: RAINBOW, scene: ["fireworks", "sparkles"], burst: "confetti" },
  { id: "lohri", name: "Lohri", group: "festival", season: "January", months: [1], emoji: "🔥", primary: "#c2410c", accent: "#facc15", tints: ["#fed7aa", "#fef08a"], greeting: "Happy Lohri", subline: "Warm wishes and warmer gifts", particles: ["🔥", "✨", "🌾"], decor: "bunting", palette: ["#f97316", "#facc15", "#dc2626", "#16a34a"], scene: ["embers"], burst: "embers" },
  { id: "makar-sankranti", name: "Makar Sankranti", group: "festival", season: "January", months: [1], emoji: "🪁", primary: "#0369a1", accent: "#f59e0b", tints: ["#bae6fd", "#fde68a"], greeting: "Happy Makar Sankranti", subline: "Let your wishes fly high", particles: ["🪁", "☀️", "✨"], decor: "bunting", palette: RAINBOW, scene: ["kites"], burst: "kites" },
  { id: "pongal", name: "Pongal", group: "festival", season: "January", months: [1], emoji: "🌾", primary: "#a16207", accent: "#16a34a", tints: ["#fef08a", "#bbf7d0"], greeting: "Happy Pongal", subline: "A harvest of happiness for your home", particles: ["🌾", "☀️", "🍯"], decor: "toran", palette: MARIGOLD, scene: ["marigold", "leaves"], burst: "marigold" },
  { id: "republic-day", name: "Republic Day", group: "festival", season: "January 26", months: [1], emoji: "🇮🇳", primary: "#ea580c", accent: "#15803d", tints: ["#fed7aa", "#bbf7d0"], greeting: "Happy Republic Day", subline: "Proudly handmade in India", particles: ["🇮🇳", "✨", "🕊️"], decor: "bunting", palette: TRICOLOUR, scene: ["confetti", "kites"], burst: "confetti" },
  { id: "valentines", name: "Valentine's Day", group: "festival", season: "February 14", months: [2], emoji: "❤️", primary: "#e11d48", accent: "#f472b6", tints: ["#fecdd3", "#fbcfe8"], greeting: "Happy Valentine's Day", subline: "Say it with a handmade gift", particles: ["❤️", "💕", "🌹"], decor: "hearts", palette: ["#e11d48", "#f472b6", "#be123c"], scene: ["hearts", "petals"], burst: "petals" },
  { id: "holi", name: "Holi", group: "festival", season: "March", months: [3], emoji: "🎨", primary: "#db2777", accent: "#16a34a", tints: ["#fbcfe8", "#bbf7d0"], greeting: "Happy Holi", subline: "Add more colour to your celebrations", particles: ["🎨", "💦", "🌈", "🌸"], decor: "bunting", palette: RAINBOW, scene: ["gulal"], burst: "gulal" },
  { id: "ugadi", name: "Ugadi / Gudi Padwa", group: "festival", season: "March – April", months: [3, 4], emoji: "🥭", primary: "#15803d", accent: "#f59e0b", tints: ["#bbf7d0", "#fde68a"], greeting: "Happy Ugadi", subline: "New beginnings, new gifts", particles: ["🥭", "🌿", "🌼"], decor: "toran", palette: MARIGOLD, scene: ["leaves", "marigold"], burst: "marigold" },
  { id: "eid", name: "Eid", group: "festival", season: "Varies by year", months: [3, 4, 6], emoji: "🌙", primary: "#047857", accent: "#ca8a04", tints: ["#a7f3d0", "#fef08a"], greeting: "Eid Mubarak", subline: "Share joy with gifts made by hand", particles: ["🌙", "⭐", "✨"], decor: "lanterns", palette: ["#ca8a04", "#047857", "#f59e0b"], scene: ["lanterns", "sparkles"], burst: "lanterns" },
  { id: "baisakhi", name: "Baisakhi", group: "festival", season: "April", months: [4], emoji: "🌾", primary: "#ca8a04", accent: "#ea580c", tints: ["#fef08a", "#fed7aa"], greeting: "Happy Baisakhi", subline: "Celebrate the harvest with handmade joy", particles: ["🌾", "🥁", "✨"], decor: "toran", palette: MARIGOLD, scene: ["marigold", "kites"], burst: "confetti" },
  { id: "easter", name: "Easter", group: "festival", season: "March – April", months: [3, 4], emoji: "🐣", primary: "#7c3aed", accent: "#eab308", tints: ["#ddd6fe", "#fef08a"], greeting: "Happy Easter", subline: "Spring gifts for the ones you love", particles: ["🥚", "🐣", "🌷"], decor: "bunting", palette: ["#a78bfa", "#facc15", "#f9a8d4", "#86efac"], scene: ["petals", "sparkles"], burst: "confetti" },
  { id: "raksha-bandhan", name: "Raksha Bandhan", group: "festival", season: "August", months: [8], emoji: "🎀", primary: "#9333ea", accent: "#f59e0b", tints: ["#e9d5ff", "#fde68a"], greeting: "Happy Raksha Bandhan", subline: "Rakhis and gifts for your sibling", particles: ["🎀", "✨", "🌸"], decor: "hearts", palette: ["#9333ea", "#f59e0b", "#ec4899"], scene: ["marigold", "sparkles"], burst: "marigold" },
  { id: "independence-day", name: "Independence Day", group: "festival", season: "August 15", months: [8], emoji: "🇮🇳", primary: "#ea580c", accent: "#15803d", tints: ["#fed7aa", "#bbf7d0"], greeting: "Happy Independence Day", subline: "Celebrate with gifts made in India", particles: ["🇮🇳", "🪁", "✨"], decor: "bunting", palette: TRICOLOUR, scene: ["kites", "confetti"], burst: "confetti" },
  { id: "janmashtami", name: "Janmashtami", group: "festival", season: "August – September", months: [8, 9], emoji: "🦚", primary: "#1d4ed8", accent: "#f59e0b", tints: ["#bfdbfe", "#fde68a"], greeting: "Happy Janmashtami", subline: "Divine gifts for a joyful celebration", particles: ["🦚", "🎶", "✨"], decor: "lanterns", palette: ["#1d4ed8", "#f59e0b", "#0ea5e9"], scene: ["sparkles", "lanterns"], burst: "sparkles" },
  { id: "ganesh-chaturthi", name: "Ganesh Chaturthi", group: "festival", season: "August – September", months: [8, 9], emoji: "🌺", primary: "#ea580c", accent: "#dc2626", tints: ["#fed7aa", "#fecaca"], greeting: "Ganpati Bappa Morya", subline: "Welcome Bappa with handmade décor", particles: ["🌺", "🪔", "✨"], decor: "toran", palette: MARIGOLD, scene: ["marigold"], burst: "marigold" },
  { id: "onam", name: "Onam", group: "festival", season: "August – September", months: [8, 9], emoji: "🌼", primary: "#a16207", accent: "#15803d", tints: ["#fef08a", "#bbf7d0"], greeting: "Happy Onam", subline: "A pookalam of gifts for your family", particles: ["🌼", "🌸", "🍃"], decor: "toran", palette: MARIGOLD, scene: ["marigold", "leaves"], burst: "marigold" },
  { id: "navratri", name: "Navratri", group: "festival", season: "September – October", months: [9, 10], emoji: "💃", primary: "#c026d3", accent: "#f59e0b", tints: ["#f5d0fe", "#fde68a"], greeting: "Happy Navratri", subline: "Nine nights, endless celebrations", particles: ["💃", "🌼", "✨"], decor: "toran", palette: ["#c026d3", "#f59e0b", "#ef4444", "#22c55e"], scene: ["marigold", "sparkles"], burst: "confetti" },
  { id: "durga-puja", name: "Durga Puja", group: "festival", season: "September – October", months: [9, 10], emoji: "🌺", primary: "#dc2626", accent: "#f59e0b", tints: ["#fecaca", "#fde68a"], greeting: "Shubho Durga Puja", subline: "Festive gifts for every pandal visit", particles: ["🌺", "🪔", "✨"], decor: "toran", palette: ["#dc2626", "#f59e0b", "#ffffff"], scene: ["marigold", "embers"], burst: "marigold" },
  { id: "dussehra", name: "Dussehra", group: "festival", season: "October", months: [10], emoji: "🏹", primary: "#b45309", accent: "#dc2626", tints: ["#fde68a", "#fecaca"], greeting: "Happy Dussehra", subline: "Celebrate the victory of good", particles: ["🏹", "🌼", "✨"], decor: "toran", palette: MARIGOLD, scene: ["embers"], burst: "fireworks" },
  { id: "karwa-chauth", name: "Karwa Chauth", group: "festival", season: "October – November", months: [10, 11], emoji: "🌙", primary: "#be123c", accent: "#f59e0b", tints: ["#fecdd3", "#fde68a"], greeting: "Happy Karwa Chauth", subline: "Gifts as special as your bond", particles: ["🌙", "✨", "❤️"], decor: "lanterns", palette: ["#be123c", "#f59e0b", "#fda4af"], scene: ["lanterns", "sparkles"], burst: "sparkles" },
  { id: "chhath", name: "Chhath Puja", group: "festival", season: "October – November", months: [10, 11], emoji: "☀️", primary: "#c2410c", accent: "#eab308", tints: ["#fed7aa", "#fef08a"], greeting: "Happy Chhath Puja", subline: "Blessings and gifts for your family", particles: ["☀️", "🪔", "✨"], decor: "toran", palette: MARIGOLD, scene: ["lanterns", "embers"], burst: "lanterns" },
  { id: "gurpurab", name: "Guru Nanak Jayanti", group: "festival", season: "November", months: [11], emoji: "🙏", primary: "#d97706", accent: "#1e3a8a", tints: ["#fde68a", "#bfdbfe"], greeting: "Happy Gurpurab", subline: "Peace, light and handmade love", particles: ["🪔", "✨", "🙏"], decor: "lanterns", palette: ["#f59e0b", "#facc15", "#1e3a8a"], scene: ["lanterns", "sparkles"], burst: "fireworks" },
  { id: "halloween", name: "Halloween", group: "festival", season: "October 31", months: [10], emoji: "🎃", primary: "#ea580c", accent: "#7e22ce", tints: ["#fed7aa", "#e9d5ff"], greeting: "Happy Halloween", subline: "Spooky-cute gifts are here", particles: ["🎃", "🦇", "👻"], decor: "lights", palette: ["#ea580c", "#7e22ce", "#84cc16"], scene: ["bats", "embers"], burst: "bats" },

  // Occasions
  { id: "womens-day", name: "Women's Day", group: "occasion", season: "March 8", months: [3], emoji: "💜", primary: "#7e22ce", accent: "#ec4899", tints: ["#e9d5ff", "#fbcfe8"], greeting: "Happy Women's Day", subline: "Celebrate the women who inspire you", particles: ["💜", "🌷", "✨"], decor: "hearts", palette: ["#7e22ce", "#ec4899", "#a855f7"], scene: ["petals", "sparkles"], burst: "confetti" },
  { id: "mothers-day", name: "Mother's Day", group: "occasion", season: "May (2nd Sunday)", months: [5], emoji: "💐", primary: "#db2777", accent: "#f59e0b", tints: ["#fbcfe8", "#fde68a"], greeting: "Happy Mother's Day", subline: "A handmade thank-you for Mom", particles: ["💐", "💖", "🌸"], decor: "hearts", palette: ["#db2777", "#f472b6", "#f59e0b"], scene: ["petals", "hearts"], burst: "petals" },
  { id: "fathers-day", name: "Father's Day", group: "occasion", season: "June (3rd Sunday)", months: [6], emoji: "💙", primary: "#1e40af", accent: "#0ea5e9", tints: ["#bfdbfe", "#bae6fd"], greeting: "Happy Father's Day", subline: "Gifts for the hero at home", particles: ["💙", "⭐", "🎁"], decor: "hearts", palette: ["#1e40af", "#0ea5e9", "#60a5fa"], scene: ["sparkles", "balloons"], burst: "confetti" },
  { id: "friendship-day", name: "Friendship Day", group: "occasion", season: "August (1st Sunday)", months: [8], emoji: "🤝", primary: "#d97706", accent: "#0ea5e9", tints: ["#fde68a", "#bae6fd"], greeting: "Happy Friendship Day", subline: "Gifts for your forever friends", particles: ["💛", "🎈", "✨"], decor: "bunting", palette: ["#f59e0b", "#0ea5e9", "#ec4899", "#22c55e"], scene: ["balloons", "confetti"], burst: "confetti" },
  { id: "teachers-day", name: "Teachers' Day", group: "occasion", season: "September 5", months: [9], emoji: "📚", primary: "#0f766e", accent: "#f59e0b", tints: ["#99f6e4", "#fde68a"], greeting: "Happy Teachers' Day", subline: "Thank your teachers with a handmade gift", particles: ["📚", "🍎", "✨"], decor: "bunting", palette: ["#0f766e", "#f59e0b", "#ef4444"], scene: ["sparkles", "leaves"], burst: "confetti" },
  { id: "childrens-day", name: "Children's Day", group: "occasion", season: "November 14", months: [11], emoji: "🎈", primary: "#0284c7", accent: "#f97316", tints: ["#bae6fd", "#fed7aa"], greeting: "Happy Children's Day", subline: "Little gifts for little smiles", particles: ["🎈", "🧸", "🍭"], decor: "bunting", palette: RAINBOW, scene: ["balloons"], burst: "balloons" },
  { id: "wedding-season", name: "Wedding Season", group: "occasion", season: "Nov – Feb", months: [11, 12, 1, 2], emoji: "💍", primary: "#9f1239", accent: "#ca8a04", tints: ["#fecdd3", "#fef08a"], greeting: "Wedding season is here", subline: "Hampers, favours and gifts for the big day", particles: ["💍", "🌸", "✨"], decor: "toran", palette: ["#be123c", "#facc15", "#f97316"], scene: ["petals", "marigold"], burst: "petals" },
  { id: "anniversary", name: "Store Anniversary", group: "occasion", season: "Any time", months: [], emoji: "🎂", primary: "#db2777", accent: "#f59e0b", tints: ["#fbcfe8", "#fde68a"], greeting: "It's our anniversary!", subline: "Thank you for being part of our story", particles: ["🎂", "🎉", "🎈"], decor: "lights", palette: ["#db2777", "#f59e0b", "#a855f7", "#22c55e"], scene: ["balloons", "sparkles"], burst: "confetti" },
  { id: "mega-sale", name: "Mega Sale", group: "occasion", season: "Any time", months: [], emoji: "🛍️", primary: "#dc2626", accent: "#facc15", tints: ["#fecaca", "#fef08a"], greeting: "Mega Sale is live", subline: "Big savings on handmade favourites", particles: ["🛍️", "💥", "🏷️"], decor: "bunting", palette: ["#dc2626", "#facc15", "#111827"], scene: ["confetti"], burst: "confetti" },
  { id: "summer", name: "Summer", group: "occasion", season: "April – June", months: [4, 5, 6], emoji: "☀️", primary: "#ea580c", accent: "#0ea5e9", tints: ["#fed7aa", "#bae6fd"], greeting: "Hello Summer", subline: "Bright, breezy picks for sunny days", particles: ["☀️", "🌴", "🍉"], decor: "bunting", palette: ["#f97316", "#0ea5e9", "#facc15", "#22c55e"], scene: ["sparkles", "leaves"], burst: "confetti" },
  { id: "monsoon", name: "Monsoon", group: "occasion", season: "June – September", months: [6, 7, 8, 9], emoji: "🌧️", primary: "#0369a1", accent: "#16a34a", tints: ["#bae6fd", "#bbf7d0"], greeting: "Monsoon specials", subline: "Cosy gifts for rainy days", particles: ["💧", "☔", "🌿"], decor: "lanterns", palette: ["#0369a1", "#22c55e", "#38bdf8"], scene: ["rain"], burst: "rain" },
  { id: "back-to-school", name: "Back to School", group: "occasion", season: "June – July", months: [6, 7], emoji: "🎒", primary: "#2563eb", accent: "#f59e0b", tints: ["#bfdbfe", "#fde68a"], greeting: "Back to school", subline: "Fun handmade picks for the new term", particles: ["✏️", "📒", "🎒"], decor: "bunting", palette: ["#2563eb", "#f59e0b", "#ef4444", "#22c55e"], scene: ["sparkles", "balloons"], burst: "confetti" },
  { id: "winter", name: "Winter", group: "occasion", season: "December – February", months: [12, 1, 2], emoji: "❄️", primary: "#0e7490", accent: "#6366f1", tints: ["#a5f3fc", "#c7d2fe"], greeting: "Winter warmers", subline: "Snuggly gifts for chilly days", particles: ["❄️", "☕", "🧣"], decor: "lights", palette: ["#67e8f9", "#a5b4fc", "#ffffff", "#38bdf8"], scene: ["snow"], burst: "snow" },
];

export const findFestiveTheme = (id: string | null | undefined) => FESTIVE_THEMES.find((t) => t.id === id) ?? null;

type FestiveSettings = { festive_theme: string; festive_until: string };

/** The theme the admin applied, unless its end date has passed. */
export function activeFestiveTheme(settings: FestiveSettings, now = new Date()) {
  const theme = findFestiveTheme(settings.festive_theme);
  if (!theme) return null;
  if (settings.festive_until && new Date(settings.festive_until) <= now) return null;
  return theme;
}
