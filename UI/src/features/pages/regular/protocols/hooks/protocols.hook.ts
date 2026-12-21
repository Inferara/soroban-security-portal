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

export const useProtocols = () => {
  const [protocols, setProtocols] = useState<ProtocolItem[]>([]);
  const [companies, setCompanies] = useState<CompanyItem[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const [protocolsData, companiesData, reportsData, vulnerabilitiesData] = await Promise.all([
          getProtocolListDataCall(),
          getCompanyListDataCall(),
          getReportsCall(),
          getAllVulnerabilitiesCall({ includeDescription: false }),
        ]);
        setProtocols(protocolsData);
        setCompanies(companiesData);
        setReports(reportsData);
        setVulnerabilities(vulnerabilitiesData);
      } catch (err) {
        console.error('Error loading protocols:', err);
        setError('Failed to load protocols');
      } finally {
        setLoading(false);
      }
    };
    void load();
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
