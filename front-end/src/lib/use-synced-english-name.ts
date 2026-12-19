"use client";

import { useRef, useState } from "react";

import { transliteratePersianName } from "@/lib/persian-name";

/** Keep the English name in sync with Persian typing until the admin edits it. */
export function useSyncedEnglishName(
  initialPersian = "",
  initialEnglish = "",
) {
  const suggested = transliteratePersianName(initialPersian);
  const stored = initialEnglish.trim();
  const [english, setEnglishState] = useState(stored || suggested);
  const locked = useRef(Boolean(stored) && stored !== suggested);

  const onPersianChange = (nextPersian: string) => {
    if (!locked.current) {
      setEnglishState(transliteratePersianName(nextPersian));
    }
  };

  const onEnglishChange = (value: string, currentPersian: string) => {
    setEnglishState(value);
    const nextSuggested = transliteratePersianName(currentPersian);
    locked.current = value.trim() !== "" && value !== nextSuggested;
  };

  return { english, onPersianChange, onEnglishChange };
}
