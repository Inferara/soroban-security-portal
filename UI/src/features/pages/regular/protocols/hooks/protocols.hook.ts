import { useEffect, useMemo, useState } from 'react';
import {
  getCompanyListDataCall,
  getProtocolListDataCall,
  getReportsCall,
  getAllVulnerabilitiesCall,
} from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { CompanyItem } from '../../../../../api/soroban-security-portal/models/company';
import { ProtocolItem } from '../../../../../api/soroban-security-portal/models/protocol';
import { Report } from '../../../../../api/soroban-security-portal/models/report';
import { Vulnerability } from '../../../../../api/soroban-security-portal/models/vulnerability';

export interface ProtocolListItem {
  protocol: ProtocolItem;
  companyName: string;
  reportsCount: number;
  vulnerabilitiesCount: number;
}

export type ProtocolSortBy = 'name' | 'reports' | 'findings';
export type SortDirection = 'asc' | 'desc';

export const filterAndSortProtocols = (
  items: ProtocolListItem[],
  searchText: string,
  companyId: number | null,
  sortBy: ProtocolSortBy,
  sortDir: SortDirection,
): ProtocolListItem[] => {
  const q = searchText.trim().toLowerCase();
  const filtered = items.filter((it) => {
    const matchesSearch =
      !q ||
      it.protocol.name.toLowerCase().includes(q) ||
      it.companyName.toLowerCase().includes(q);
    const matchesCompany = companyId == null || it.protocol.companyId === companyId;
    return matchesSearch && matchesCompany;
  });

  return [...filtered].sort((a, b) => {
    let cmp: number;
    if (sortBy === 'name') {
      cmp = a.protocol.name.localeCompare(b.protocol.name);
    } else if (sortBy === 'reports') {
      cmp = a.reportsCount - b.reportsCount;
    } else {
      cmp = a.vulnerabilitiesCount - b.vulnerabilitiesCount;
    }
    return sortDir === 'asc' ? cmp : -cmp;
  });
};

export const useProtocols = () => {
  const [protocols, setProtocols] = useState<ProtocolItem[]>([]);
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const [protocolsData, companiesData] = await Promise.all([
          getProtocolListDataCall(),
          getCompanyListDataCall().catch((err) => {
            console.error('Error loading companies:', err);
            return [] as CompanyItem[];
          }),
        ]);
        if (cancelled) return;
        setProtocols(protocolsData);
        setCompanies(companiesData);
      } catch (err) {
        console.error('Error loading protocols:', err);
        if (!cancelled) setError('Failed to load protocols');
        return;
      } finally {
        if (!cancelled) setLoading(false);
      }

      // Counts are loaded separately so the protocol list appears first and a
      // failure in either count call does not hide the list.
      void getReportsCall()
        .then((reportsData) => {
          if (!cancelled) setReports(reportsData);
        })
        .catch((err) => {
          console.error('Error loading report counts:', err);
        });

      void getAllVulnerabilitiesCall({ includeDescription: false })
        .then((vulnerabilitiesData) => {
          if (!cancelled) setVulnerabilities(vulnerabilitiesData);
        })
        .catch((err) => {
          console.error('Error loading finding counts:', err);
        });
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const items: ProtocolListItem[] = useMemo(() => {
    const companyById = new Map<number, string>();
    companies.forEach((c) => companyById.set(c.id, c.name));

    const reportsByProtocol = new Map<number, number>();
    const reportsByProtocolName = new Map<string, number>();
    reports.forEach((r) => {
      if (r.protocolId != null) {
        reportsByProtocol.set(r.protocolId, (reportsByProtocol.get(r.protocolId) ?? 0) + 1);
      }
      if (r.protocolName) {
        const key = r.protocolName.toLowerCase();
        reportsByProtocolName.set(key, (reportsByProtocolName.get(key) ?? 0) + 1);
      }
    });

    const vulnsByProtocol = new Map<number, number>();
    const vulnsByProtocolName = new Map<string, number>();
    vulnerabilities.forEach((v) => {
      if (v.protocolId != null) {
        vulnsByProtocol.set(v.protocolId, (vulnsByProtocol.get(v.protocolId) ?? 0) + 1);
      }
      if (v.protocolName) {
        const key = v.protocolName.toLowerCase();
        vulnsByProtocolName.set(key, (vulnsByProtocolName.get(key) ?? 0) + 1);
      }
    });

    return protocols.map((p) => {
      const nameKey = p.name.toLowerCase();
      const reportsCount = reportsByProtocol.get(p.id) ?? reportsByProtocolName.get(nameKey) ?? 0;
      const vulnerabilitiesCount = vulnsByProtocol.get(p.id) ?? vulnsByProtocolName.get(nameKey) ?? 0;
      return {
        protocol: p,
        companyName: p.companyId ? (companyById.get(p.companyId) ?? '') : '',
        reportsCount,
        vulnerabilitiesCount,
      };
    });
  }, [protocols, companies, reports, vulnerabilities]);

  return { items, loading, error, companies };
};
