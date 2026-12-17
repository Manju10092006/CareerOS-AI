(function (global) {
  const STORAGE_KEY = "careeros10ProgressV2";
  const LEGACY_KEY = "careeros10Profile";
  const DEFAULT_ACADEMICS = { math: 7, science: 7, biology: 7, english: 7, social: 7 };
  const LAST_STEP = 4;

  const nonblank = (value) => typeof value === "string" && value.trim().length > 0;
  const strings = (value, limit) => Array.isArray(value)
    ? [...new Set(value.filter(nonblank))].slice(0, limit)
    : [];
  const record = (value) => value && typeof value === "object" && !Array.isArray(value);

  function normalizeProfile(value) {
    const profile = record(value) ? value : {};
    const academics = record(profile.academics) ? profile.academics : {};
    return {
      name: nonblank(profile.name) ? profile.name : "",
      role: ["student", "parent"].includes(profile.role) ? profile.role : "",
      city: nonblank(profile.city) ? profile.city : "hyderabad",
      board: nonblank(profile.board) ? profile.board : "",
      budget: nonblank(profile.budget) ? profile.budget : "mid",
      interests: strings(profile.interests, 5),
      goals: strings(profile.goals, 3),
      learningStyle: ["balanced", "practical", "academic"].includes(profile.learningStyle)
        ? profile.learningStyle : "balanced",
      academics: Object.fromEntries(Object.entries(DEFAULT_ACADEMICS).map(([key, fallback]) => {
        const value = academics[key];
        return [key, Number.isInteger(value) && value >= 1 && value <= 10 ? value : fallback];
      }))
    };
  }

  function canProceed(profile, step) {
    return [
      nonblank(profile.name) && ["student", "parent"].includes(profile.role),
      nonblank(profile.city),
      nonblank(profile.board) && nonblank(profile.budget),
      strings(profile.interests, 5).length > 0 && strings(profile.goals, 3).length > 0,
      true
    ][step] === true;
  }

  function normalizeProgress(value) {
    const profile = normalizeProfile(value?.profile);
    const firstIncomplete = [0, 1, 2, 3].find((step) => !canProceed(profile, step));
    const cleanStep = Number.isInteger(value?.step)
      ? Math.max(0, Math.min(LAST_STEP, value.step)) : 0;
    const completed = value?.completed === true && cleanStep === LAST_STEP && firstIncomplete === undefined;
    return {
      profile,
      step: Math.min(cleanStep, firstIncomplete ?? LAST_STEP),
      completed
    };
  }

  function loadProgress(storage) {
    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY));
      if (record(saved) && record(saved.profile)) return normalizeProgress(saved);
    } catch { /* Invalid or unavailable storage should not block guidance. */ }
    try {
      const legacy = JSON.parse(storage.getItem(LEGACY_KEY));
      if (record(legacy)) return normalizeProgress({ profile: legacy });
    } catch { /* There is no usable saved draft. */ }
    return normalizeProgress();
  }

  function saveProgress(storage, value) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(normalizeProgress(value)));
      return true;
    } catch {
      return false;
    }
  }

  function clearProgress(storage) {
    let cleared = true;
    for (const key of [LEGACY_KEY, STORAGE_KEY]) {
      try {
        storage.removeItem(key);
        if (storage.getItem(key) !== null) cleared = false;
      } catch {
        cleared = false;
      }
    }
    return cleared;
  }

  const api = { canProceed, loadProgress, saveProgress, clearProgress, STORAGE_KEY, LEGACY_KEY };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.CareerOSGuidanceProgress = api;
})(globalThis);
