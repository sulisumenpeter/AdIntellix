export interface SessionProject {
  id: string;
  name: string;
  organization_id?: string;
}

export interface ActiveOrgProject {
  organizationId: string;
  projectId: string;
  projects: SessionProject[];
}

const ZERO_UUID = '00000000-0000-0000-0000-000000000000';

/**
 * Resolves the active organization and project for the current authenticated user,
 * validating any cached localStorage values against the server session to prevent
 * stale cross-account 403 Forbidden errors.
 */
export async function resolveActiveOrgProject(forceRefresh = false): Promise<ActiveOrgProject> {
  const storedOrgId = typeof window !== 'undefined' ? localStorage.getItem('adintelix_org_id') || '' : '';
  const storedProjectId = typeof window !== 'undefined' ? localStorage.getItem('adintelix_project_id') || '' : '';

  if (forceRefresh && typeof window !== 'undefined') {
    try {
      localStorage.removeItem('adintelix_org_id');
      localStorage.removeItem('adintelix_project_id');
    } catch {}
  }

  try {
    const res = await fetch('/api/competitor-ads', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      const projects: SessionProject[] = Array.isArray(data.projects) ? data.projects : [];
      const fallbackOrgId: string = data.organizationId || '';

      const validOrgIds = new Set<string>(
        [fallbackOrgId, ...projects.map((p) => p.organization_id || '')].filter(Boolean)
      );

      let resolvedOrgId =
        !forceRefresh && storedOrgId && storedOrgId !== ZERO_UUID && validOrgIds.has(storedOrgId)
          ? storedOrgId
          : fallbackOrgId;

      const matchingProjects = projects.filter(
        (p) => !p.organization_id || p.organization_id === resolvedOrgId
      );
      const validStoredProject =
        !forceRefresh &&
        storedProjectId &&
        storedProjectId !== ZERO_UUID &&
        projects.find(
          (p) =>
            p.id === storedProjectId &&
            (!p.organization_id || !resolvedOrgId || p.organization_id === resolvedOrgId)
        );

      const selectedProject = validStoredProject || matchingProjects[0] || projects[0];
      const resolvedProjectId = selectedProject?.id || '';
      if (!resolvedOrgId && selectedProject?.organization_id) {
        resolvedOrgId = selectedProject.organization_id;
      }

      if (typeof window !== 'undefined') {
        try {
          if (resolvedOrgId) localStorage.setItem('adintelix_org_id', resolvedOrgId);
          else localStorage.removeItem('adintelix_org_id');

          if (resolvedProjectId) localStorage.setItem('adintelix_project_id', resolvedProjectId);
          else localStorage.removeItem('adintelix_project_id');
        } catch {}
      }

      return {
        organizationId: resolvedOrgId,
        projectId: resolvedProjectId,
        projects,
      };
    }
  } catch (err) {
    console.error('Failed to resolve active org/project:', err);
  }

  return {
    organizationId: storedOrgId && storedOrgId !== ZERO_UUID ? storedOrgId : '',
    projectId: storedProjectId && storedProjectId !== ZERO_UUID ? storedProjectId : '',
    projects: [],
  };
}
