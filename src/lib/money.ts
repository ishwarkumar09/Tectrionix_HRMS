const MONEY_PATTERN = /^-?\d+(\.\d{1,2})?$/;

export function isMoneyAmount(value: string) {
  return MONEY_PATTERN.test(value.trim());
}

export function moneyToPaise(value: string | number) {
  const text = String(value).trim();
  if (!MONEY_PATTERN.test(text)) {
    throw new Error("Enter a valid amount.");
  }
  const negative = text.startsWith("-");
  const [rupees, fraction = ""] = text.replace("-", "").split(".");
  const paise = Number(rupees) * 100 + Number((fraction + "00").slice(0, 2));
  return negative ? -paise : paise;
}

export function paiseToMoney(paise: number) {
  const negative = paise < 0;
  const absolute = Math.abs(Math.round(paise));
  const rupees = Math.floor(absolute / 100);
  const remainder = String(absolute % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${rupees}.${remainder}`;
}

export function addMoney(...values: Array<string | number>) {
  return paiseToMoney(values.reduce<number>((sum, value) => sum + moneyToPaise(value), 0));
}

export function subtractMoney(left: string | number, right: string | number) {
  return paiseToMoney(moneyToPaise(left) - moneyToPaise(right));
}

export function multiplyMoney(value: string | number, factor: number) {
  return paiseToMoney(Math.round(moneyToPaise(value) * factor));
}

export function percentOfMoney(value: string | number, percent: string | number) {
  const rate = Number(percent);
  if (!Number.isFinite(rate)) {
    throw new Error("Enter a valid percent.");
  }
  return paiseToMoney(Math.round((moneyToPaise(value) * rate) / 100));
}

export function minMoney(left: string | number, right: string | number) {
  return moneyToPaise(left) <= moneyToPaise(right) ? paiseToMoney(moneyToPaise(left)) : paiseToMoney(moneyToPaise(right));
}

export function compareMoney(left: string | number, right: string | number) {
  return moneyToPaise(left) - moneyToPaise(right);
}

export function formatMoney(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return "Not available";
  }
  const amount = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(amount)) {
    return "Not available";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
