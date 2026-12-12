import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { environment } from '../../../../../environments/environment';
import { 
  getReportByIdCall,
  getProtocolByIdCall,
  getAuditorByIdCall,
  getCompanyByIdCall,
  getAllVulnerabilitiesCall,
  getReportsCall
} from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { ApiError } from '../../../../../api/rest-api';
import { Report, ReportSearch } from '../../../../../api/soroban-security-portal/models/report';
import { ProtocolItem } from '../../../../../api/soroban-security-portal/models/protocol';
import { AuditorItem } from '../../../../../api/soroban-security-portal/models/auditor';
import { CompanyItem } from '../../../../../api/soroban-security-portal/models/company';
import { Vulnerability, VulnerabilitySearch } from '../../../../../api/soroban-security-portal/models/vulnerability';
import { isValidSeverity } from '../../../../../utils/color-utils';

// The database has both "High" and "high".
const severityName = (severity: string) =>
  severity && isValidSeverity(severity) ? severity[0].toUpperCase() + severity.slice(1).toLowerCase() : severity;

interface ReportStatistics {
  totalVulnerabilities: number;
  severityBreakdown: { [key: string]: number };
  vulnerabilitiesByCategory?: { [key: number]: number };
}

export const useReportDetails = () => {
  const { id } = useParams<{ id: string }>();
  const reportId = parseInt(id ?? '0');
  const auth = useAuth();
  
  const [report, setReport] = useState<Report | null>(null);
  const [protocol, setProtocol] = useState<ProtocolItem | null>(null);
  const [auditor, setAuditor] = useState<AuditorItem | null>(null);
  const [company, setCompany] = useState<CompanyItem | null>(null);
  const [protocolReports, setProtocolReports] = useState<Report[]>([]);
  const [auditorReports, setAuditorReports] = useState<Report[]>([]);
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [statistics, setStatistics] = useState<ReportStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // PDF handling state
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfLoadError, setPdfLoadError] = useState(false);

  const calculateStatistics = (vulnerabilities: Vulnerability[]): ReportStatistics => {
    const severityBreakdown: { [key: string]: number } = {};
    const vulnerabilitiesByCategory: { [key: number]: number } = {};

    vulnerabilities.forEach(vuln => {
      // Count severity breakdown
      if (vuln.severity) {
        severityBreakdown[vuln.severity] = (severityBreakdown[vuln.severity] || 0) + 1;
      }
      // Count by category
      vulnerabilitiesByCategory[vuln.category] = (vulnerabilitiesByCategory[vuln.category] || 0) + 1;
    });

    return {
      totalVulnerabilities: vulnerabilities.length,
      severityBreakdown,
      vulnerabilitiesByCategory,
    };
  };

  const fetchPdfForViewing = async () => {
    if (!reportId) {
      return;
    }

    setPdfLoading(true);
    setPdfLoadError(false);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/pdf'
      };
      if (auth.user?.access_token) {
        headers['Authorization'] = `Bearer ${auth.user.access_token}`;
      }
      const response = await fetch(`${environment.apiUrl}/api/v1/reports/${reportId}/download`, {
        headers
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setPdfBlobUrl(url);
    } catch (error) {
      console.error('Error fetching PDF:', error);
      setPdfLoadError(true);
    } finally {
      setPdfLoading(false);
    }
  };

  const retryPdfLoad = () => {
    setPdfLoadError(false);
    setPdfBlobUrl(null);
    fetchPdfForViewing();
  };

  // Cleanup blob URL when component unmounts
  useEffect(() => {
    return () => {
      if (pdfBlobUrl) {
        URL.revokeObjectURL(pdfBlobUrl);
      }
    };
  }, [pdfBlobUrl]);

  const fetchReportDetails = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!reportId) {
        setError('Report not found');
        return;
      }

      // Fetch report details
      const reportData = await getReportByIdCall(reportId);
      setReport(reportData);

      // Fetch related entities in parallel
      const promises = [];
      
      if (reportData.protocolId) {
        promises.push(getProtocolByIdCall(reportData.protocolId));
      } else {
        promises.push(Promise.resolve(null));
      }
      
      if (reportData.auditorId) {
        promises.push(getAuditorByIdCall(reportData.auditorId));
      } else {
        promises.push(Promise.resolve(null));
      }

      if (reportData.companyId) {
        promises.push(getCompanyByIdCall(reportData.companyId));
      } else {
        promises.push(Promise.resolve(null));
      }

      const [protocolData, auditorData, companyData] = await Promise.all(promises);
      
      setProtocol(protocolData as ProtocolItem | null);
      setAuditor(auditorData as AuditorItem | null);
      setCompany(companyData as CompanyItem | null);

      // Fetch vulnerabilities for this report
      const query: VulnerabilitySearch = {
        reportIds: [reportData.id]
      };
      const vulnerabilitiesData = (await getAllVulnerabilitiesCall(query))
        .map(vuln => ({ ...vuln, severity: severityName(vuln.severity) }));
      setVulnerabilities(vulnerabilitiesData);

      // Calculate statistics
      const stats = calculateStatistics(vulnerabilitiesData);
      setStatistics(stats);

    } catch (err) {
      console.error('Error fetching report details:', err);
      setError(err instanceof ApiError && err.status === 404 ? 'Report not found' : 'Failed to load report details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchReportDetails();
  }, [reportId]);

  // Other audits of the same protocol, then others by the same auditor, the newest first.
  useEffect(() => {
    if (!report) return;
    const others = async (search: ReportSearch) => {
      const reports = await getReportsCall({ ...search, sortBy: 'date', sortDirection: 'desc' });
      return reports.filter(r => r.id !== report.id);
    };
    const load = async () => {
      const [byProtocol, byAuditor] = await Promise.all([
        report.protocolId ? others({ protocolId: report.protocolId }) : [],
        report.auditorId ? others({ auditorId: report.auditorId }) : [],
      ]);
      setProtocolReports(byProtocol);
      setAuditorReports(byAuditor.filter(r => !byProtocol.some(p => p.id === r.id)));
    };
    // The page is complete without them, and the API client has shown the error.
    load().catch(() => undefined);
  }, [report]);

  return {
    report,
    protocol,
    auditor,
    company,
    protocolReports,
    auditorReports,
    vulnerabilities,
    statistics,
    loading,
    error,
    reportId,
    // PDF handling
    pdfBlobUrl,
    pdfLoading,
    pdfLoadError,
    fetchPdfForViewing,
    retryPdfLoad
  };
};