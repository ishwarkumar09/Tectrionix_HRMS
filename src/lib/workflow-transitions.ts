export function isWorkflowTransitionAllowed(input: {
  fromStatusId: string;
  toStatusId: string;
  transitions: Array<{ fromStatusId: string; toStatusId: string }>;
}) {
  if (input.fromStatusId === input.toStatusId) {
    return true;
  }
  if (input.transitions.length === 0) {
    return true;
  }
  return input.transitions.some(
    (transition) =>
      transition.fromStatusId === input.fromStatusId &&
      transition.toStatusId === input.toStatusId,
  );
}
