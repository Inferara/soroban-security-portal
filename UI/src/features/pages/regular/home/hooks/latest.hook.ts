import { useEffect, useState } from 'react';
import {
  getReportsCall,
  getVulnerabilitiesCall,
  VULNERABILITY_SEARCH_MAX_PAGE_SIZE,
} from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import { Report } from '../../../../../api/soroban-security-portal/models/report';
import { Vulnerability } from '../../../../../api/soroban-security-portal/models/vulnerability';

const COUNT = 5;

/** As many as the search gives at once. */
const PAGE_SIZE = VULNERABILITY_SEARCH_MAX_PAGE_SIZE;

/** One audit can bring dozens of findings; more than two would fill the list. */
const FINDINGS_PER_REPORT = 2;

const isCritical = (finding: Vulnerability) => finding.severity?.toLowerCase() === 'critical';

// One without a date goes last.
const time = (finding: Vulnerability) => new Date(finding.date).getTime() || 0;

// The findings of one audit often have the same date, so the worst go first.
function pickFindings(findings: Vulnerability[]): Vulnerability[] {
  // A finding can be on two pages if one was added in between.
  const unique = [...new Map(findings.map(f => [f.id, f])).values()];
  const sorted = unique.sort((a, b) =>
    time(b) - time(a)
    || Number(isCritical(b)) - Number(isCritical(a))
    || b.id - a.id);
  const perReport = new Map<number, number>();
  return sorted
    .filter(({ reportId }) => {
      const seen = perReport.get(reportId) ?? 0;
      perReport.set(reportId, seen + 1);
      return seen < FINDINGS_PER_REPORT;
    })
    .slice(0, COUNT);
}

const getPage = (page: number) => getVulnerabilitiesCall({
  // The search tells the spellings apart, and the database has both.
  severities: ['Critical', 'critical', 'High', 'high'],
  sortBy: 'date',
  sortDirection: 'desc',
  page,
  pageSize: PAGE_SIZE,
  includeDescription: false,
});

async function latestFindings(): Promise<Vulnerability[]> {
  const first = await getPage(1);
  const picked = pickFindings(first);
  if (picked.length === COUNT || first.length < PAGE_SIZE) return picked;
  // Two audits filled the page. One more page is enough, and the list can do without it.
  const second = await getPage(2).catch(() => []);
  return pickFindings([...first, ...second]);
}

/** Each list is undefined until it has loaded, and empty if it doesn't load. */
export const useLatest = () => {
  const [findings, setFindings] = useState<Vulnerability[]>();
  const [reports, setReports] = useState<Report[]>();

  useEffect(() => {
    latestFindings().then(setFindings).catch(() => setFindings([]));
    getReportsCall({ sortBy: 'date', sortDirection: 'desc' })
      .then(found => setReports(found.slice(0, COUNT))).catch(() => setReports([]));
  }, []);

  return { findings, reports };
};
