import { useCallback, useEffect, useState } from 'react';
import {
  getSeveritiesCall,
  getTagsCall,
  getProtocolListDataCall,
  getAuditorListDataCall,
  getSourceCall,
  getReportListDataCall,
  getCompanyListDataCall,
  getVulnerabilitiesWithTotalCall
} from '../../../../../api/soroban-security-portal/soroban-security-portal-api';
import {
  Vulnerability,
  VulnerabilitySeverity,
  VulnerabilitySource,
} from '../../../../../api/soroban-security-portal/models/vulnerability';
import { Report } from '../../../../../api/soroban-security-portal/models/report';
import { ProtocolItem } from '../../../../../api/soroban-security-portal/models/protocol';
import { AuditorItem } from '../../../../../api/soroban-security-portal/models/auditor';
import { TagItem } from '../../../../../api/soroban-security-portal/models/tag';
import { CompanyItem } from '../../../../../api/soroban-security-portal/models/company';
import { toSearch, VulnerabilityFilters } from '../vulnerability-filters';

interface Answer {
  /** The request this answers. */
  request: string;
  items: Vulnerability[];
  total: number;
  failed: boolean;
}

/** The findings that match the filters. */
export const useVulnerabilities = (filters: VulnerabilityFilters) => {
  const [answer, setAnswer] = useState<Answer>({ request: '', items: [], total: 0, failed: false });
  const [attempt, setAttempt] = useState(1);

  const search = JSON.stringify(toSearch(filters));
  const request = `${attempt} ${search}`;

  useEffect(() => {
    let outdated = false;
    getVulnerabilitiesWithTotalCall(JSON.parse(search)).then(
      ({ items, total }) => {
        if (!outdated) setAnswer({ request, items, total, failed: false });
      },
      () => {
        if (!outdated) setAnswer({ request, items: [], total: 0, failed: true });
      },
    );
    return () => {
      outdated = true;
    };
  }, [request]);

  const retry = useCallback(() => setAttempt(n => n + 1), []);

  return {
    vulnerabilitiesList: answer.items,
    totalItems: answer.total,
    failed: answer.failed,
    isLoading: answer.request !== request,
    retry,
  };
};

/** What the visitor can filter by. */
export const useVulnerabilityOptions = () => {
  const [severitiesList, setSeveritiesList] = useState<VulnerabilitySeverity[]>([]);
  const [tagsList, setTagsList] = useState<TagItem[]>([]);
  const [protocolsList, setProtocolsList] = useState<ProtocolItem[]>([]);
  const [companiesList, setCompaniesList] = useState<CompanyItem[]>([]);
  const [auditorsList, setAuditorsList] = useState<AuditorItem[]>([]);
  const [sourceList, setSourceList] = useState<VulnerabilitySource[]>([]);
  const [reportsList, setReportsList] = useState<Report[]>([]);

  useEffect(() => {
    // The API client has already shown the error; without its list, that one filter is empty.
    const load = <T>(call: Promise<T>, set: (value: T) => void) => void call.then(set, () => undefined);
    load(getSeveritiesCall(), setSeveritiesList);
    load(getTagsCall(), setTagsList);
    load(getCompanyListDataCall(), setCompaniesList);
    load(getProtocolListDataCall(), setProtocolsList);
    load(getAuditorListDataCall(), setAuditorsList);
    load(getSourceCall(), setSourceList);
    load(getReportListDataCall(), setReportsList);
  }, []);

  return { severitiesList, tagsList, companiesList, protocolsList, auditorsList, sourceList, reportsList };
};
