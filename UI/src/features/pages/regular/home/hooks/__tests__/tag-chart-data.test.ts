import { describe, expect, it } from 'vitest';
import { VulnerabilityStatistics } from '../../../../../../api/soroban-security-portal/models/vulnerability';
import { TagChartColors, TagChartOtherColor } from '../../../../../../theme/constants';
import { getTagChartData } from '../tag-chart-data';

const statistics = (byTag: Record<string, number>): VulnerabilityStatistics => ({
  total: 100,
  bySeverity: {},
  byTag,
  byCategory: {},
});

describe('getTagChartData', () => {
  it('shows the top tags with distinct colors and groups the rest into Other', () => {
    const byTag = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`tag-${index}`, 30 - index]));
    const data = getTagChartData(statistics(byTag));

    expect(data).toHaveLength(TagChartColors.length + 1);
    expect(data.slice(0, TagChartColors.length).map(item => item.id)).toEqual(
      Array.from({ length: TagChartColors.length }, (_, index) => `tag-${index}`),
    );
    expect(data[TagChartColors.length]).toMatchObject({ id: 'other-tags', value: 43, color: TagChartOtherColor });
    expect(new Set(data.map(item => item.color)).size).toBe(data.length);
  });

  it('uses counts instead of percentages in the labels', () => {
    const data = getTagChartData(statistics({ reentrancy: 7, 'access-control': 3, 'arithmetic-overflow': 2 }));

    expect(data.map(item => item.label)).toEqual([
      '7 findings tagged reentrancy',
      '3 findings tagged access-control',
      '2 findings tagged arithmetic-overflow',
    ]);
    expect(data.every(item => !item.label.includes('%'))).toBe(true);
  });

  it('keeps a tag color when the counts change', () => {
    const first = getTagChartData(statistics({ reentrancy: 9, oracle: 8, upgradeable: 7 }));
    const second = getTagChartData(statistics({ oracle: 9, upgradeable: 8, reentrancy: 7 }));
    const colorOf = (tag: string, data: typeof first) => data.find(item => item.id === tag)!.color;

    for (const tag of ['reentrancy', 'oracle', 'upgradeable']) {
      expect(colorOf(tag, second)).toBe(colorOf(tag, first));
    }
  });

  it('keeps colors when two tags with the same hash slot swap ranks', () => {
    // 'oracle' and 'upgradeable' hash to the same starting color.
    const first = getTagChartData(statistics({ upgradeable: 9, oracle: 8 }));
    const second = getTagChartData(statistics({ oracle: 9, upgradeable: 8 }));
    const colorOf = (tag: string, data: typeof first) => data.find(item => item.id === tag)!.color;

    expect(colorOf('oracle', second)).toBe(colorOf('oracle', first));
    expect(colorOf('upgradeable', second)).toBe(colorOf('upgradeable', first));
    expect(colorOf('oracle', first)).not.toBe(colorOf('upgradeable', first));
  });

  it('labels the Other slice as tag uses, since its counts overlap', () => {
    const byTag = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`tag-${index}`, 30 - index]));
    const other = getTagChartData(statistics(byTag)).find(item => item.id === 'other-tags')!;

    expect(other.label).toBe('Other tags (43 tag uses)');
  });

  it('leaves out tags with no findings', () => {
    const data = getTagChartData(statistics({ reentrancy: 4, oracle: 0 }));

    expect(data.map(item => item.id)).toEqual(['reentrancy']);
  });
});
