import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useCachedState } from "../utils/useCachedState";
import { usePortalAuth } from './PortalAuthContext';
import { portalRequest, portalToken } from '../api/portal';
import { getToken } from '../api/client';

export interface PortalJob {
  id: number;
  title: string;
  department: string;
  location: string;
  type: string;
  salary: string;
  description: string;
  requirements: string;
  status: string;
  postedDate: string;
}

export interface PortalApplication {
  id: number;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  candidateLocation: string;
  candidateSkills: string;
  jobId: number;
  jobTitle: string;
  resumeUrl: string;
  applicationStatus: string;
  appliedAt: string;
}

interface PortalContextType {
  jobs: PortalJob[];
  applications: PortalApplication[];
  isLoading: boolean;
  /** True when the last attempt to load jobs failed. */
  jobsError: boolean;
  applyToJob: (candidateId: string, jobId: number, resumeName: string) => Promise<void>;
  updateApplicationStatus: (applicationId: number, newStatus: string) => Promise<void>;
  refreshApplications: () => Promise<void>;
  refreshJobs: () => Promise<void>;
}

const PortalContext = createContext<PortalContextType | undefined>(undefined);

const toJob = (j: any): PortalJob => ({
  id: j.id,
  title: j.title,
  department: j.department || '',
  location: j.location || 'Remote',
  type: j.employment_type || 'Full-time',
  salary: j.salary_range || 'Competitive',
  description: j.description || '',
  requirements: j.requirements || '',
  status: j.status || 'Active',
  postedDate: (j.created_at || new Date().toISOString()).split('T')[0],
});

const toApplication = (a: any): PortalApplication => ({
  id: a.id,
  candidateId: a.candidate_id,
  candidateName: a.candidate_name,
  candidateEmail: a.candidate_email,
  candidatePhone: a.candidate_phone,
  candidateLocation: a.candidate_location,
  candidateSkills: a.candidate_skills,
  jobId: a.job_id,
  jobTitle: a.job_title,
  resumeUrl: a.resume_url,
  applicationStatus: a.application_status,
  appliedAt: a.applied_at || '',
});

/** `staff` = used inside the dashboard, with the staff session. */
export const PortalProvider: React.FC<{ children: ReactNode; staff?: boolean }> = ({ children, staff }) => {
  const { candidate } = usePortalAuth();
  const [jobs, setJobs, hasJobs] = useCachedState<PortalJob[]>("publicJobs", []);
  const [applications, setApplications] = useCachedState<PortalApplication[]>(
    staff ? "applications:staff" : "applications:mine",
    []
  );
  const [isLoading, setIsLoading] = useState(!hasJobs);
  const [jobsError, setJobsError] = useState(false);

  const sessionToken = () => (staff ? getToken() : portalToken.get());

  const fetchJobs = async () => {
    try {
      const rows = await portalRequest<any[]>('GET', '/jobs/public', undefined, null);
      setJobs(rows.map(toJob));
      setJobsError(false);
    } catch (err) {
      console.error('Error loading jobs:', err);
      setJobsError(true);
    }
  };

  const fetchApplications = async () => {
    const token = sessionToken();
    if (!token) {
      setApplications([]);
      return;
    }
    try {
      const rows = await portalRequest<any[]>('GET', '/applications', undefined, token);
      setApplications(rows.map(toApplication));
    } catch (err) {
      console.error('Error loading applications:', err);
    }
  };

  useEffect(() => {
    fetchJobs().finally(() => setIsLoading(false));
  }, []);

  // Reload when the applicant signs in or out, so nothing stays on screen.
  useEffect(() => {
    fetchApplications();
  }, [candidate?.id]);

  const applyToJob = async (_candidateId: string, jobId: number, resumeName: string) => {
    // The server takes the applicant from the token, not from the client.
    await portalRequest('POST', '/applications', { job_id: jobId, resume_url: resumeName });
    await fetchApplications();
  };

  const updateApplicationStatus = async (applicationId: number, newStatus: string) => {
    await portalRequest(
      'PATCH',
      `/applications/${applicationId}`,
      { application_status: newStatus },
      sessionToken()
    );
    await fetchApplications();
  };

  return (
    <PortalContext.Provider value={{
      jobs,
      applications,
      isLoading,
      jobsError,
      applyToJob,
      updateApplicationStatus,
      refreshApplications: fetchApplications,
      refreshJobs: fetchJobs
    }}>
      {children}
    </PortalContext.Provider>
  );
};

export const usePortal = () => {
  const context = useContext(PortalContext);
  if (!context) throw new Error('usePortal must be used within a PortalProvider');
  return context;
};
