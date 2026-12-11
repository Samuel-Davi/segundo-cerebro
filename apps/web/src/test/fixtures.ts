let counter = 0;
/** Deterministic, valid UUIDs for fixtures. */
export const uuid = (seed?: number): string => {
  const value = seed ?? (counter += 1);
  return `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`;
};
