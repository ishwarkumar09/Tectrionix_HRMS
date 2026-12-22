export function leaveRequestOverlapsRange(
  startDate: string,
  endDate: string,
  from?: string,
  to?: string,
) {
  if (from && endDate < from) {
    return false;
  }
  if (to && startDate > to) {
    return false;
  }
  return true;
}
