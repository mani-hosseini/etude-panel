import {
  nextStoredEnglishName,
  resolveEnglishName,
  transliteratePersianName,
} from './persian-name';

describe('transliteratePersianName', () => {
  it('uses the usual English spelling for common names', () => {
    expect(transliteratePersianName('آوا')).toBe('Ava');
    expect(transliteratePersianName('محمدی')).toBe('Mohammadi');
    expect(transliteratePersianName('بابک')).toBe('Babak');
    expect(transliteratePersianName('رشیدیان')).toBe('Rashidian');
    expect(transliteratePersianName('محسن')).toBe('Mohsen');
    expect(transliteratePersianName('فراهانی')).toBe('Farahani');
  });

  it('keeps a usable Latin spelling for names outside the dictionary', () => {
    expect(transliteratePersianName('مانی (علی)')).toBe('Mani Ali');
    expect(transliteratePersianName('رضایی')).toBe('Rezaei');
  });
});

describe('resolveEnglishName', () => {
  it('keeps a provided English name', () => {
    expect(resolveEnglishName('Ava Marie', 'آوا')).toBe('Ava Marie');
  });

  it('fills English from Persian when the English field is empty', () => {
    expect(resolveEnglishName('', 'سارا')).toBe('Sara');
    expect(resolveEnglishName(undefined, 'حسینی')).toBe('Hosseini');
  });
});

describe('nextStoredEnglishName', () => {
  it('keeps a manual English correction when Persian changes', () => {
    expect(
      nextStoredEnglishName({
        provided: undefined,
        existingEnglish: 'Ava Marie',
        existingPersian: 'آوا',
        nextPersian: 'سارا',
        persianChanged: true,
      }),
    ).toBeUndefined();
  });

  it('updates an auto English name when Persian changes', () => {
    expect(
      nextStoredEnglishName({
        provided: undefined,
        existingEnglish: 'Ava',
        existingPersian: 'آوا',
        nextPersian: 'سارا',
        persianChanged: true,
      }),
    ).toBe('Sara');
  });
});
