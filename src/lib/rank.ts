const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const MIN_CHAR = ALPHABET[0]!;
const MAX_CHAR = ALPHABET[ALPHABET.length - 1]!;
export const MAX_RANK_LENGTH = 48;

function alphabetIndex(char: string) {
  const index = ALPHABET.indexOf(char);
  if (index === -1) {
    throw new Error(`Unsupported rank character: ${char}`);
  }
  return index;
}

function charAt(value: string, index: number, fallback: string) {
  return index < value.length ? value[index]! : fallback;
}

export function rankBetween(before: string | null, after: string | null): string {
  if (before && after && before >= after) {
    throw new Error("Rank neighbors must be in ascending order.");
  }

  const left = before ?? "";
  const right = after ?? "";
  let prefix = "";

  for (let index = 0; index < MAX_RANK_LENGTH; index += 1) {
    const leftChar = charAt(left, index, MIN_CHAR);
    const rightChar = right.length === 0 ? MAX_CHAR : charAt(right, index, MIN_CHAR);

    if (leftChar === rightChar) {
      prefix += leftChar;
      continue;
    }

    const leftIndex = alphabetIndex(leftChar);
    const rightIndex = alphabetIndex(rightChar);

    if (rightIndex - leftIndex > 1) {
      const mid = ALPHABET[Math.floor((leftIndex + rightIndex) / 2)]!;
      return prefix + mid;
    }

    prefix += leftChar;
    const restLeft = left.slice(index + 1);
    return prefix + rankBetween(restLeft.length > 0 ? restLeft : null, null);
  }

  throw new Error("Unable to allocate a rank between the selected neighbors.");
}

export function ranksAreOrdered(ranks: readonly string[]) {
  for (let index = 1; index < ranks.length; index += 1) {
    if (ranks[index - 1]! >= ranks[index]!) {
      return false;
    }
  }
  return true;
}

export function rankNeedsRebalance(rank: string) {
  return rank.length >= MAX_RANK_LENGTH;
}

export function evenRanks(count: number) {
  if (count <= 0) {
    return [];
  }

  const ranks: string[] = [];
  let previous: string | null = null;
  for (let index = 0; index < count; index += 1) {
    const next = rankBetween(previous, null);
    ranks.push(next);
    previous = next;
  }
  return ranks;
}

export function sortByRank<T extends { rankOrder: string; issueKey?: string }>(items: T[]) {
  return [...items].sort((left, right) => {
    if (left.rankOrder === right.rankOrder) {
      return (left.issueKey ?? "").localeCompare(right.issueKey ?? "");
    }
    return left.rankOrder < right.rankOrder ? -1 : 1;
  });
}
