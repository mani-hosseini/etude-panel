import { ENGLISH_NAME_PATTERN, normalizeEnglishName } from './mappers';

/**
 * Suggest a Latin spelling for a Persian personal name.
 * Common names use their usual English form. Anything else is transliterated
 * so the admin form and the API can fill an English name from the Persian one.
 */

const NAME_MAP: Record<string, string> = {
  آوا: 'Ava',
  آوین: 'Avin',
  آتنا: 'Atena',
  آتوسا: 'Atousa',
  آذر: 'Azar',
  آرزو: 'Arezou',
  آرمان: 'Arman',
  آرمین: 'Armin',
  آرش: 'Arash',
  آریا: 'Aria',
  آرین: 'Arian',
  آریانا: 'Ariana',
  آزاده: 'Azadeh',
  آیدا: 'Aida',
  آیدین: 'Aydin',
  ابراهیم: 'Ebrahim',
  احمد: 'Ahmad',
  احسان: 'Ehsan',
  اسماعیل: 'Esmail',
  اشکان: 'Ashkan',
  امیر: 'Amir',
  امیرحسین: 'Amirhossein',
  امیرعلی: 'Amirali',
  امین: 'Amin',
  امید: 'Omid',
  الناز: 'Elnaz',
  الهه: 'Elaheh',
  الهام: 'Elham',
  بهار: 'Bahar',
  بهرام: 'Bahram',
  بهزاد: 'Behzad',
  بهناز: 'Behnaz',
  بهنام: 'Behnam',
  بابک: 'Babak',
  باران: 'Baran',
  بردیا: 'Bardia',
  بنفشه: 'Banafsheh',
  پارسا: 'Parsa',
  پریسا: 'Parisa',
  پریا: 'Pariya',
  پویا: 'Pouya',
  پیمان: 'Peyman',
  ترانه: 'Taraneh',
  تینا: 'Tina',
  جمشید: 'Jamshid',
  جواد: 'Javad',
  حامد: 'Hamed',
  حانیه: 'Hanieh',
  حسن: 'Hassan',
  حسین: 'Hossein',
  حمید: 'Hamid',
  حورا: 'Houra',
  خاطره: 'Khatereh',
  خسرو: 'Khosrow',
  داریوش: 'Dariush',
  دانا: 'Dana',
  دریا: 'Darya',
  دلارا: 'Delara',
  دلارام: 'Delaram',
  دنیا: 'Donya',
  رادین: 'Radin',
  رامین: 'Ramin',
  رایان: 'Rayan',
  رها: 'Raha',
  رضا: 'Reza',
  رومینا: 'Romina',
  زهرا: 'Zahra',
  زهره: 'Zohreh',
  سارا: 'Sara',
  سارینا: 'Sarina',
  سامان: 'Saman',
  ساناز: 'Sanaz',
  سپهر: 'Sepehr',
  سپیده: 'Sepideh',
  ستایش: 'Setayesh',
  سحر: 'Sahar',
  سروش: 'Soroush',
  سعید: 'Saeed',
  سمیرا: 'Samira',
  سمیه: 'Somayeh',
  سهراب: 'Sohrab',
  سهیل: 'Soheil',
  سهیلا: 'Soheila',
  سودابه: 'Soudabeh',
  سوگند: 'Sogand',
  سینا: 'Sina',
  سیاوش: 'Siavash',
  شادی: 'Shadi',
  شایان: 'Shayan',
  شبنم: 'Shabnam',
  شقایق: 'Shaghayegh',
  شهرزاد: 'Shahrzad',
  شهرام: 'Shahram',
  شهلا: 'Shahla',
  شیرین: 'Shirin',
  شیما: 'Shima',
  صادق: 'Sadegh',
  صالح: 'Saleh',
  صبا: 'Saba',
  طاها: 'Taha',
  طناز: 'Tanaz',
  عاطفه: 'Atefeh',
  عباس: 'Abbas',
  عرفان: 'Erfan',
  عسل: 'Asal',
  علی: 'Ali',
  علیرضا: 'Alireza',
  غزل: 'Ghazal',
  فاطمه: 'Fatemeh',
  فائزه: 'Faezeh',
  فرانک: 'Faranak',
  فرزاد: 'Farzad',
  فرزانه: 'Farzaneh',
  فرشته: 'Fereshteh',
  فرهاد: 'Farhad',
  فرید: 'Farid',
  فریده: 'Farideh',
  فریبا: 'Fariba',
  کیان: 'Kian',
  کیانا: 'Kiana',
  کیارش: 'Kiarash',
  کاوه: 'Kaveh',
  کامران: 'Kamran',
  کامبیز: 'Kambiz',
  کیمیا: 'Kimia',
  گلناز: 'Golnaz',
  لادن: 'Ladan',
  لیلا: 'Leila',
  مانی: 'Mani',
  مازیار: 'Maziar',
  محمد: 'Mohammad',
  محمود: 'Mahmoud',
  محسن: 'Mohsen',
  مرتضی: 'Morteza',
  مریم: 'Maryam',
  مسعود: 'Masoud',
  مصطفی: 'Mostafa',
  معصومه: 'Masoumeh',
  مهدی: 'Mehdi',
  مهسا: 'Mahsa',
  مهتاب: 'Mahtab',
  مهرداد: 'Mehrdad',
  مهرناز: 'Mehrnaz',
  مینا: 'Mina',
  میلاد: 'Milad',
  نازنین: 'Nazanin',
  ناهید: 'Nahid',
  ندا: 'Neda',
  نرگس: 'Narges',
  نسترن: 'Nastaran',
  نگار: 'Negar',
  نگین: 'Negin',
  نوید: 'Navid',
  نیما: 'Nima',
  نیلوفر: 'Niloufar',
  نیکان: 'Nikan',
  هادی: 'Hadi',
  هانیه: 'Hanieh',
  هستی: 'Hasti',
  هلیا: 'Helia',
  هنگامه: 'Hengameh',
  یاسمن: 'Yasaman',
  یاسمین: 'Yasamin',
  یگانه: 'Yeganeh',
  یوسف: 'Yousef',
  احمدی: 'Ahmadi',
  محمدی: 'Mohammadi',
  حسینی: 'Hosseini',
  رضایی: 'Rezaei',
  کریمی: 'Karimi',
  موسوی: 'Mousavi',
  جعفری: 'Jafari',
  نوری: 'Nouri',
  صادقی: 'Sadeghi',
  مرادی: 'Moradi',
  رحیمی: 'Rahimi',
  کاظمی: 'Kazemi',
  اکبری: 'Akbari',
  حیدری: 'Heydari',
  نجفی: 'Najafi',
  باقری: 'Bagheri',
  طاهری: 'Taheri',
  عباسی: 'Abbasi',
  قاسمی: 'Ghasemi',
  یوسفی: 'Yousefi',
  ملکی: 'Maleki',
  شریفی: 'Sharifi',
  امینی: 'Amini',
  فرهادی: 'Farhadi',
  رستمی: 'Rostami',
  صالحی: 'Salehi',
  نادری: 'Naderi',
  توکلی: 'Tavakoli',
  اسدی: 'Asadi',
  محمودی: 'Mahmoudi',
  سلیمانی: 'Soleimani',
  خانی: 'Khani',
  زارعی: 'Zarei',
  نظری: 'Nazari',
  هاشمی: 'Hashemi',
  میرزایی: 'Mirzaei',
  ابراهیمی: 'Ebrahimi',
  فتحی: 'Fathi',
  کمالی: 'Kamali',
  جلالی: 'Jalali',
  بهرامی: 'Bahrami',
  خسروی: 'Khosravi',
  انصاری: 'Ansari',
  دهقانی: 'Dehghani',
  رشیدیان: 'Rashidian',
  فراهانی: 'Farahani',
  شناوری: 'Shenavari',
  رشیدی: 'Rashidi',
};

const SUFFIXES: Array<[string, string]> = [
  ['زاده', 'zadeh'],
  ['نژاد', 'nezhad'],
  ['پور', 'pour'],
  ['یان', 'ian'],
  ['وند', 'vand'],
];

const LETTERS: Record<string, string> = {
  ا: 'a',
  آ: 'a',
  ب: 'b',
  پ: 'p',
  ت: 't',
  ث: 's',
  ج: 'j',
  چ: 'ch',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ر: 'r',
  ز: 'z',
  ژ: 'zh',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'z',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'gh',
  ک: 'k',
  گ: 'g',
  ل: 'l',
  م: 'm',
  ن: 'n',
  و: 'v',
  ه: 'h',
  ی: 'i',
  ء: '',
  ئ: 'y',
  ؤ: 'o',
};

const VOWEL_LETTERS = new Set(['ا', 'آ', 'و', 'ی', 'ئ', 'ؤ']);

function normalizePersian(value: string) {
  return value
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[()（）]/g, ' ')
    .replace(/\u200c/g, ' ')
    .replace(/[^\u0600-\u06FF\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalize(value: string) {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function latinVav(prev: string | undefined, next: string | undefined, index: number) {
  if (index === 0) return 'v';
  if (!next) return 'u';
  if (VOWEL_LETTERS.has(next)) return 'v';
  if (prev && !VOWEL_LETTERS.has(prev) && !VOWEL_LETTERS.has(next)) return 'o';
  return 'v';
}

function fallbackWord(word: string) {
  const chars = [...word];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    const prev = chars[i - 1];
    const next = chars[i + 1];
    let latin = '';
    if (ch === 'و') latin = latinVav(prev, next, i);
    else if (ch === 'ه' && i === chars.length - 1) latin = 'eh';
    else if (ch === 'ی') latin = i === 0 ? 'y' : 'i';
    else if (ch === 'ا' && i === 0) latin = 'a';
    else latin = LETTERS[ch] ?? '';

    if (
      latin &&
      next === 'و' &&
      !VOWEL_LETTERS.has(ch) &&
      latinVav(ch, chars[i + 2], i + 1) === 'v'
    ) {
      out += `${latin}a`;
      continue;
    }

    out += latin;
    if (
      next &&
      latin &&
      !VOWEL_LETTERS.has(ch) &&
      ch !== 'ه' &&
      !VOWEL_LETTERS.has(next) &&
      /[bcdfghjklmnpqrstvwxyz]$/i.test(out)
    ) {
      out += 'a';
    }
  }
  return out.replace(/aa+/g, 'a');
}

function transliterateWord(word: string) {
  const known = NAME_MAP[word];
  if (known) return known;

  for (const [suffix, latinSuffix] of SUFFIXES) {
    if (word.length > suffix.length + 1 && word.endsWith(suffix)) {
      const stem = word.slice(0, -suffix.length);
      const stemLatin = NAME_MAP[stem] ?? fallbackWord(stem);
      return `${stemLatin}${latinSuffix}`;
    }
  }

  if (word.length > 2 && word.endsWith('ی')) {
    const stem = word.slice(0, -1);
    const stemLatin = NAME_MAP[stem] ?? fallbackWord(stem);
    return `${stemLatin}i`;
  }

  return fallbackWord(word);
}

/** Latin spelling for a Persian first or last name, or empty if nothing usable remains. */
export function transliteratePersianName(value: string) {
  const normalized = normalizePersian(value);
  if (!normalized) return '';
  const latin = normalized
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((word) => capitalize(transliterateWord(word)))
    .join(' ')
    .replace(/[^A-Za-z '\-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return latin.slice(0, 40).trim();
}

/** Use the admin's English spelling when present; otherwise fill it from Persian. */
export function resolveEnglishName(
  provided: string | null | undefined,
  persian: string,
) {
  const source = provided?.trim()
    ? normalizeEnglishName(provided)
    : transliteratePersianName(persian);
  if (
    source.length < 2 ||
    source.length > 40 ||
    !ENGLISH_NAME_PATTERN.test(source)
  ) {
    return '';
  }
  return source;
}

/**
 * Next English value for an update.
 * `undefined` means leave the stored English name unchanged.
 */
export function nextStoredEnglishName(input: {
  provided: string | null | undefined;
  existingEnglish: string | null | undefined;
  existingPersian: string;
  nextPersian: string;
  persianChanged: boolean;
}) {
  if (typeof input.provided === 'string' && input.provided.trim()) {
    return normalizeEnglishName(input.provided);
  }
  if (input.provided !== undefined) {
    return resolveEnglishName(undefined, input.nextPersian) || null;
  }
  if (!input.persianChanged) return undefined;
  const existing = input.existingEnglish?.trim() ?? '';
  if (
    !existing ||
    existing === transliteratePersianName(input.existingPersian)
  ) {
    return resolveEnglishName(undefined, input.nextPersian) || existing || null;
  }
  return undefined;
}
