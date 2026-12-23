/**
 * Formats a count with the singular or plural form of a word.
 * @param count - The number of items
 * @param singular - The word to use when the count is 1
 * @param plural - The word to use otherwise (defaults to singular + "s")
 * @returns The count followed by the matching word (e.g., 1 -> "1 report", 2 -> "2 reports")
 */
export const pluralize = (count: number, singular: string, plural = `${singular}s`): string =>
  `${count} ${count === 1 ? singular : plural}`;
