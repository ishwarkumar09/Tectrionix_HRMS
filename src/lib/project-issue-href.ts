export function searchParamsRecordToString(
  raw: Record<string, string | string[] | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) {
      params.set(key, first);
    }
  }
  return params.toString();
}

export function projectIssueHref(
  projectId: string,
  issueId: string,
  currentSearch = "",
) {
  const params = new URLSearchParams(
    currentSearch.startsWith("?") ? currentSearch.slice(1) : currentSearch,
  );
  params.set("issue", issueId);
  const query = params.toString();
  return query ? `/projects/${projectId}?${query}` : `/projects/${projectId}`;
}
