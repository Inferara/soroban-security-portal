import { useState, useEffect } from 'react';
import { useAuth } from 'react-oidc-context';
import { getVulnerabilitiesStatistics, getVulnerabilitiesStatisticsChanges, getReportStatisticsChanges, getProtocolStatisticsChanges, getAuditorStatisticsChanges } from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { VulnerabilityStatistics, StatisticsChanges, getCategoryColorByLabel, getCategoryIdByLabel, getCategoryLabel } from '../../../../../api/soroban-security-portal/models/vulnerability';
import { getTagChartData } from './tag-chart-data';

export interface VulnerabilityStatisticsBySeverity {
  critical: number;
  high: number;
  medium: number;
  low: number;
  note: number;
  total: number;
}

export interface PieChartData {
  id: string;
  value: number;
  label: string;
  color: string;
}

export type FilterType = 'tag' | 'category';

export type VulnerabilityStatisticsState = ReturnType<typeof useVulnerabilityStatistics>;

export const useVulnerabilityStatistics = () => {
  const auth = useAuth();

  const [vulnerabilities, setVulnerabilities] = useState<VulnerabilityStatistics>();
  const [statistics, setStatistics] = useState<VulnerabilityStatisticsBySeverity>({
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    note: 0,
    total: 0
  });
  const [pieChartData, setPieChartData] = useState<PieChartData[]>([]);
  // What pieChartData shows now.
  const [pieChartFilter, setPieChartFilter] = useState<FilterType>('category');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vulnerabilitiesStatisticsChange, setVulnerabilitiesStatisticsChange] = useState<StatisticsChanges>();
  const [reportsStatisticsChange, setReportsStatisticsChange] = useState<StatisticsChanges>();
  const [protocolsStatisticsChange, setProtocolsStatisticsChange] = useState<StatisticsChanges>();
  const [auditorsStatisticsChange, setAuditorsStatisticsChange] = useState<StatisticsChanges>();

  const mapStatistics = (vulns?: VulnerabilityStatistics): VulnerabilityStatisticsBySeverity => {
    if (!vulns) {
      return {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        note: 0,
        total: 0
      };
    }
    const stats = {
      critical: vulns.bySeverity['critical'] || 0,
      high: vulns.bySeverity['high'] || 0,
      medium: vulns.bySeverity['medium'] || 0,
      low: vulns.bySeverity['low'] || 0,
      note: vulns.bySeverity['note'] || 0,
      total: vulns.total
    };
    return stats;
  };

  const generateTagPieChartData = (vulns: VulnerabilityStatistics): PieChartData[] => {
    return getTagChartData(vulns);
  };

  const generateCategoryPieChartData = (vulns: VulnerabilityStatistics): PieChartData[] => {
    const categoryCounts = new Map<string, number>();
    Object.entries(vulns.byCategory).forEach(([category, count]) => {
      categoryCounts.set(category, count);
    });

    const total = vulns.total || 1;

    return Array.from(categoryCounts.entries()).map(([category, count]) => ({
      id: category,
      value: count,
      label: `${Math.round((count / total) * 100)}% ${getCategoryLabel(getCategoryIdByLabel(category)!)}`,
      color: getCategoryColorByLabel(category)
    })).sort((a, b) => {
      const aId = getCategoryIdByLabel(a.id)!;
      const bId = getCategoryIdByLabel(b.id)!;
      return aId - bId;
    });
  }

  const generatePieChartData = (filterType: FilterType, vulns?: VulnerabilityStatistics): PieChartData[] => {
    if (!vulns) return [];
    return filterType === 'tag' ? generateTagPieChartData(vulns) : generateCategoryPieChartData(vulns);
  };

  const updatePieChartData = (filterType: FilterType) => {
    setPieChartData(generatePieChartData(filterType, vulnerabilities));
    setPieChartFilter(filterType);
  };

  const loadStatistics = async () => {
    try {
      setLoading(true);
      setError(null);

      const vulns = await getVulnerabilitiesStatistics();
      setVulnerabilities(vulns);

      const stats = mapStatistics(vulns);
      setStatistics(stats);

      const vulnerabilitiesStatisticsChange = await getVulnerabilitiesStatisticsChanges();
      setVulnerabilitiesStatisticsChange(vulnerabilitiesStatisticsChange);
      const reportsStatisticsChange = await getReportStatisticsChanges();
      setReportsStatisticsChange(reportsStatisticsChange);
      const protocolsStatisticsChange = await getProtocolStatisticsChanges();
      setProtocolsStatisticsChange(protocolsStatisticsChange);
      const auditorsStatisticsChange = await getAuditorStatisticsChanges();
      setAuditorsStatisticsChange(auditorsStatisticsChange);

      setPieChartData(generatePieChartData('category', vulns));
      setPieChartFilter('category');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load vulnerabilities';
      // For unauthenticated users, silently fall back to empty data instead of surfacing auth errors
      if (!auth.isAuthenticated && message.toLowerCase().includes('authentication required')) {
        const emptyStats = mapStatistics(undefined);
        setVulnerabilities(undefined);
        setStatistics(emptyStats);
        setVulnerabilitiesStatisticsChange(undefined);
        setReportsStatisticsChange(undefined);
        setProtocolsStatisticsChange(undefined);
        setAuditorsStatisticsChange(undefined);
        setPieChartData([]);
      } else {
        setError(message);
        console.error('Error loading vulnerabilities:', err);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatistics();
    // Rerun when authentication state changes (login or logout)
  }, [auth.isAuthenticated]);

  return {
    vulnerabilities,
    statistics,
    pieChartData,
    pieChartFilter,
    loading,
    error,
    vulnerabilitiesStatisticsChange,
    reportsStatisticsChange,
    protocolsStatisticsChange,
    auditorsStatisticsChange,
    refresh: loadStatistics,
    updatePieChartData
  };
};
