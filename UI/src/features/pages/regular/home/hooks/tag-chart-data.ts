import { VulnerabilityStatistics } from '../../../../../api/soroban-security-portal/models/vulnerability';
import { TagChartColors, TagChartOtherColor } from '../../../../../theme/constants';

export interface TagChartDatum {
  id: string;
  value: number;
  label: string;
  color: string;
}

export const OTHER_TAGS_ID = 'other-tags';

const MAX_TOP_TAGS = TagChartColors.length;

const countLabel = (count: number) => `${count} ${count === 1 ? 'finding' : 'findings'}`;

const hashTag = (tag: string) =>
  Array.from(tag.toLowerCase()).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0);

export const getTagChartData = (statistics: VulnerabilityStatistics): TagChartDatum[] => {
  const entries = Object.entries(statistics.byTag)
    .filter(([, count]) => count > 0)
    .sort(([tagA, countA], [tagB, countB]) => countB - countA || tagA.localeCompare(tagB));

  const usedColors = new Set<string>();
  const colorFor = (tag: string) => {
    const start = hashTag(tag) % TagChartColors.length;
    for (let offset = 0; offset < TagChartColors.length; offset += 1) {
      const color = TagChartColors[(start + offset) % TagChartColors.length];
      if (!usedColors.has(color)) {
        usedColors.add(color);
        return color;
      }
    }
    return TagChartColors[start];
  };

  const topEntries = entries.slice(0, MAX_TOP_TAGS);

  // Hand out colors in tag-name order, not rank order, so a tag keeps its color when ranks change.
  const colorByTag = new Map<string, string>();
  topEntries
    .map(([tag]) => tag)
    .sort((tagA, tagB) => tagA.localeCompare(tagB))
    .forEach(tag => colorByTag.set(tag, colorFor(tag)));

  const topTags = topEntries.map(([tag, count]) => ({
    id: tag,
    value: count,
    label: `${countLabel(count)} tagged ${tag}`,
    color: colorByTag.get(tag)!,
  }));

  if (entries.length <= MAX_TOP_TAGS) {
    return topTags;
  }

  const otherCount = entries.slice(MAX_TOP_TAGS).reduce((sum, [, count]) => sum + count, 0);

  return [
    ...topTags,
    {
      id: OTHER_TAGS_ID,
      value: otherCount,
      // Counts overlap: one finding can carry several of these tags, so this is tag uses, not findings.
      label: `Other tags (${otherCount} ${otherCount === 1 ? 'tag use' : 'tag uses'})`,
      color: TagChartOtherColor,
    },
  ];
};
