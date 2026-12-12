import type { Locale } from "@/i18n/types";
import {
  parseStudentLevel,
  STUDENT_LEVEL_STYLE,
  type StudentLevel,
} from "@/lib/student-level";

export const PATH_TRACKS = [
  { key: "technique", label: "تکنیک" },
  { key: "theory", label: "تئوری موسیقی" },
  { key: "solfege", label: "سلفژ" },
  { key: "piece", label: "قطعه" },
] as const;

export type PathTrackKey = (typeof PATH_TRACKS)[number]["key"];

export type PianoLevelCurriculum = {
  level: StudentLevel;
  technique: string;
  theory: string;
  solfege: string;
  pieces: string[];
};

/** برنامه آموزشی پیانو اتود — از تابلوی مسیر سطح‌بندی آکادمی */
export const PIANO_PATH: PianoLevelCurriculum[] = [
  {
    level: 1,
    technique: "درس ۷۴ بایر (Beyer)",
    theory: "فصل ۱ و ۲ کتاب تئوری موسیقی پرویز منصوری",
    solfege: "۱۰ درس اول پوتزولی (Pozzoli)",
    pieces: ["Minuet — Bach", "Secret Garden"],
  },
  {
    level: 2,
    technique: "پایان کتاب بایر · ۱۰ درس اول هانون (Hanon)",
    theory: "فصل ۳ کتاب تئوری موسیقی پرویز منصوری",
    solfege: "۱۰ درس اول فصل اول پوتزولی",
    pieces: ["Für Elise — Beethoven"],
  },
  {
    level: 3,
    technique:
      "درس ۴۰ چرنی (Czerny) · ۳۰ درس اول هانون · صفحه ۵۶ و ۵۷ کتاب گام و آرپژ",
    theory: "فصل ۵ کتاب تئوری موسیقی پرویز منصوری",
    solfege: "۱۰ درس اول فصل اول و ۱۰ درس فصل دوم پوتزولی",
    pieces: [
      "Valse in A minor — Chopin",
      "Prelude in B minor — Chopin",
      "Nocturne 21 یا 19 — Chopin",
    ],
  },
  {
    level: 4,
    technique: "چرنی ۵۹۹ · گام ماژور و آرپژ با هانون · آکورد شکسته گام و آرپژ",
    theory: "فصل ۶ کتاب تئوری موسیقی پرویز منصوری",
    solfege: "پایان فصل اول و ۲۰ درس فصل دوم پوتزولی",
    pieces: ["Ocean of Hope", "Nocturne 1 — Chopin"],
  },
  {
    level: 5,
    technique: "۱۰ درس اول هانون · چرنی ۲۹۹ · بخش دوم کتاب گام و آرپژ",
    theory: "فصل ۱۰ کتاب تئوری موسیقی پرویز منصوری",
    solfege: "پایان کتاب پوتزولی (۱۰ درس سرایش)",
    pieces: [
      "Valse 1 — Chopin",
      "Sonate in C major — Mozart",
      "Invention 4 و 5 — Bach",
    ],
  },
  {
    level: 6,
    technique: "پایان چرنی ۲۹۹ · پایان کتاب گام و آرپژ · هانون",
    theory: "فصل ۱۱ کتاب تئوری موسیقی پرویز منصوری",
    solfege: "پایان کتاب پوتزولی",
    pieces: ["Prelude & Fugue 2 — Bach", "Impromptu Op.90 No.2 — Schubert"],
  },
  {
    level: 7,
    technique: "پایان کتاب چرنی ۲۹۹",
    theory: "فصل ۱۲ کتاب تئوری موسیقی پرویز منصوری (پایان کتاب)",
    solfege: "دشیفر و آوازخوانی مقدماتی",
    pieces: ["Fantaisie-Impromptu — Chopin", "Prelude 2 — Rachmaninoff"],
  },
  {
    level: 8,
    technique: "اتودهای شوپن ۹، ۱۲، ۱۴ و ۲۱",
    theory: "فصل ۱ تا ۲۷ کتاب هارمونی دوبفسکی",
    solfege: "دشیفر و آوازخوانی متوسط",
    pieces: ["Moonlight Sonata — Beethoven", "Toccata and Fugue in D minor — Bach"],
  },
  {
    level: 9,
    technique: "اتودهای شوپن ۲، ۱۳ و ۲۳",
    theory: "فصل ۲۸ تا ۴۵ کتاب هارمونی دوبفسکی",
    solfege: "دشیفر و آوازخوانی پیشرفته",
    pieces: ["La Campanella — Franz Liszt"],
  },
  {
    level: 10,
    technique: "اتودهای شوپن ۱، ۴ و ۵",
    theory: "فصل ۴۶ تا ۶۰ کتاب هارمونی دوبفسکی (پایان کتاب)",
    solfege: "دشیفر قطعات باخ",
    pieces: ["Hungarian Rhapsody No.2 — Franz Liszt"],
  },
];

export const PIANO_PATH_INTRO =
  "مسیر پیمایشی برای تعیین سطح و هدف‌گذاری پیشرفت هنرجو. در هر سطح علاوه بر تکنیک، تئوری موسیقی، سلفژ و توانایی نواختن قطعات مشخص شده است.";

export const PIANO_PATH_CREDIT = {
  curator: "استاد بابک رشیدیان",
  editor: "مهندس علی روشندل",
};

const PIANO_PATH_EN: PianoLevelCurriculum[] = [
  {
    level: 1,
    technique: "Beyer, lesson 74",
    theory: "Chapters 1–2, Parviz Mansouri’s music theory",
    solfege: "First 10 lessons of Pozzoli",
    pieces: ["Minuet — Bach", "Secret Garden"],
  },
  {
    level: 2,
    technique: "End of Beyer · first 10 Hanon lessons",
    theory: "Chapter 3, Parviz Mansouri’s music theory",
    solfege: "First 10 lessons of Pozzoli, chapter 1",
    pieces: ["Für Elise — Beethoven"],
  },
  {
    level: 3,
    technique:
      "Czerny, lesson 40 · first 30 Hanon lessons · pages 56–57 of Scales and Arpeggios",
    theory: "Chapter 5, Parviz Mansouri’s music theory",
    solfege: "First 10 lessons of chapter 1 and 10 lessons of chapter 2, Pozzoli",
    pieces: [
      "Valse in A minor — Chopin",
      "Prelude in B minor — Chopin",
      "Nocturne 21 or 19 — Chopin",
    ],
  },
  {
    level: 4,
    technique:
      "Czerny 599 · major scales and arpeggios with Hanon · broken chords",
    theory: "Chapter 6, Parviz Mansouri’s music theory",
    solfege: "End of chapter 1 and 20 lessons of chapter 2, Pozzoli",
    pieces: ["Ocean of Hope", "Nocturne 1 — Chopin"],
  },
  {
    level: 5,
    technique: "First 10 Hanon lessons · Czerny 299 · part 2 of Scales and Arpeggios",
    theory: "Chapter 10, Parviz Mansouri’s music theory",
    solfege: "End of Pozzoli (10 sight-singing lessons)",
    pieces: [
      "Valse 1 — Chopin",
      "Sonata in C major — Mozart",
      "Inventions 4 and 5 — Bach",
    ],
  },
  {
    level: 6,
    technique: "End of Czerny 299 · end of Scales and Arpeggios · Hanon",
    theory: "Chapter 11, Parviz Mansouri’s music theory",
    solfege: "End of Pozzoli",
    pieces: ["Prelude & Fugue 2 — Bach", "Impromptu Op.90 No.2 — Schubert"],
  },
  {
    level: 7,
    technique: "End of Czerny 299",
    theory: "Chapter 12, Parviz Mansouri’s music theory (end of the book)",
    solfege: "Introductory score reading and singing",
    pieces: ["Fantaisie-Impromptu — Chopin", "Prelude 2 — Rachmaninoff"],
  },
  {
    level: 8,
    technique: "Chopin études 9, 12, 14, and 21",
    theory: "Chapters 1–27, Dubovsky harmony",
    solfege: "Intermediate score reading and singing",
    pieces: ["Moonlight Sonata — Beethoven", "Toccata and Fugue in D minor — Bach"],
  },
  {
    level: 9,
    technique: "Chopin études 2, 13, and 23",
    theory: "Chapters 28–45, Dubovsky harmony",
    solfege: "Advanced score reading and singing",
    pieces: ["La Campanella — Franz Liszt"],
  },
  {
    level: 10,
    technique: "Chopin études 1, 4, and 5",
    theory: "Chapters 46–60, Dubovsky harmony (end of the book)",
    solfege: "Score reading of Bach pieces",
    pieces: ["Hungarian Rhapsody No.2 — Franz Liszt"],
  },
];

const TRACK_LABELS: Record<Locale, Record<PathTrackKey, string>> = {
  fa: {
    technique: "تکنیک",
    theory: "تئوری موسیقی",
    solfege: "سلفژ",
    piece: "قطعه",
  },
  en: {
    technique: "Technique",
    theory: "Music theory",
    solfege: "Solfège",
    piece: "Piece",
  },
};

export function trackLabel(key: PathTrackKey, locale: Locale = "fa"): string {
  return TRACK_LABELS[locale][key];
}

export function pathIntro(locale: Locale = "fa"): string {
  if (locale === "en") {
    return "A path for placing each student and setting progress goals. Every level sets technique, music theory, solfège, and the pieces to play.";
  }
  return PIANO_PATH_INTRO;
}

export function pathCredit(locale: Locale = "fa") {
  if (locale === "en") {
    return {
      curatorLabel: "Compiled by",
      curator: "Babak Rashidian",
      editorLabel: "Prepared by",
      editor: "Ali Roshandel",
    };
  }
  return {
    curatorLabel: "گردآوری",
    curator: PIANO_PATH_CREDIT.curator,
    editorLabel: "تهیه و تنظیم",
    editor: PIANO_PATH_CREDIT.editor,
  };
}

export function curriculumView(
  level: StudentLevel,
  locale: Locale = "fa",
): PianoLevelCurriculum {
  if (locale === "en") return PIANO_PATH_EN[level - 1]!;
  return PIANO_PATH[level - 1]!;
}

export type TrackProgress = Record<PathTrackKey, number>;

export const TRACK_CATEGORY_MAP: Record<string, PathTrackKey> = {
  تکنیک: "technique",
  هانون: "technique",
  گام: "technique",
  تئوری: "theory",
  "تئوری موسیقی": "theory",
  سلفژ: "solfege",
  قطعه: "piece",
};

export function emptyTracks(): TrackProgress {
  return { technique: 0, theory: 0, solfege: 0, piece: 0 };
}

export function averageTracksFromItems(
  items: Array<{ category: string; score?: number; progress?: number }>,
): TrackProgress {
  const buckets: Record<PathTrackKey, number[]> = {
    technique: [],
    theory: [],
    solfege: [],
    piece: [],
  };
  for (const item of items) {
    const key = TRACK_CATEGORY_MAP[item.category] ?? "technique";
    if ((item.score ?? 0) > 0) buckets[key].push(item.score!);
  }
  const avg = (values: number[]) =>
    values.length === 0
      ? 0
      : Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
  return {
    technique: avg(buckets.technique),
    theory: avg(buckets.theory),
    solfege: avg(buckets.solfege),
    piece: avg(buckets.piece),
  };
}

export type LevelProgressState = "done" | "current" | "locked";

export function tracksForLevel(
  level: StudentLevel,
  currentLevel: StudentLevel,
  currentTracks?: TrackProgress,
): TrackProgress {
  if (level < currentLevel) {
    return { technique: 100, theory: 100, solfege: 100, piece: 100 };
  }
  if (level > currentLevel) {
    return emptyTracks();
  }
  return currentTracks ?? emptyTracks();
}

export function averageTrackProgress(tracks: TrackProgress): number {
  const values = PATH_TRACKS.map((t) => tracks[t.key]);
  return Math.round(values.reduce((sum, n) => sum + n, 0) / values.length);
}

export function overallPathPercent(
  currentLevel: StudentLevel,
  currentTracks?: TrackProgress,
): number {
  const currentAvg = averageTrackProgress(currentTracks ?? emptyTracks());
  const completed = currentLevel - 1;
  return Math.round(((completed + currentAvg / 100) / 10) * 100);
}

export function levelState(
  level: StudentLevel,
  currentLevel: StudentLevel,
): LevelProgressState {
  if (level < currentLevel) return "done";
  if (level === currentLevel) return "current";
  return "locked";
}

export function curriculumFor(level: StudentLevel): PianoLevelCurriculum {
  return PIANO_PATH[level - 1]!;
}

export function pathChartRows(
  currentLevel: StudentLevel,
  currentTracks?: TrackProgress,
) {
  return PIANO_PATH.map((item) => {
    const tracks = tracksForLevel(item.level, currentLevel, currentTracks);
    return {
      level: item.level,
      label: String(item.level),
      progress: averageTrackProgress(tracks),
      fill: STUDENT_LEVEL_STYLE[item.level].color,
      state: levelState(item.level, currentLevel),
      tracks,
    };
  });
}

export function trackChartRows(tracks: TrackProgress = emptyTracks()) {
  return PATH_TRACKS.map((track) => ({
    key: track.key,
    label: track.label,
    progress: tracks[track.key],
  }));
}

export function resolvePathLevel(
  value: string | number | null | undefined,
): StudentLevel {
  return parseStudentLevel(value);
}
