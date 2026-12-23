/** One received delivery, as typed in the form and printed on the label. */
export type Shipment = {
  /** Shipment type: DR (sea) or AR (air). Picked, not typed. */
  prefix: string;
  /** Shipment number without the prefix, digits only. */
  shipment: string;
  date: string;
  mark: string;
  ctn: string;
  /** What the quantity counts: CTN (cartons) or PCS (pieces, e.g. spare parts). */
  unit: string;
  tw: string;
  pw: string;
  nw: string;
  shop: string;
  item: string;
};

/** A stored label: the delivery plus its record code and print history. */
export type SavedLabel = Shipment & {
  code: string;
  printCount: number;
  createdBy: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string | null;
  lastPrintedAt: string | null;
};

export const SHIPMENT_KEYS = [
  "prefix",
  "shipment",
  "date",
  "mark",
  "ctn",
  "unit",
  "tw",
  "pw",
  "nw",
  "shop",
  "item",
] as const satisfies readonly (keyof Shipment)[];

export const shipmentNo = (s: Shipment) => (s.shipment ? `${s.prefix}${s.shipment}` : "");

/** yyyy-mm-dd -> dd/mm/yyyy for the label. */
export function showDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : "";
}

/** Returns what is wrong with a delivery, or null when it can be saved. */
export function validate(s: Shipment): string | null {
  for (const k of SHIPMENT_KEYS) {
    if (typeof s[k] !== "string" || !s[k].trim()) return "Fill every field.";
    if (s[k].length > 200) return "A value is too long.";
  }
  if (s.prefix !== "DR" && s.prefix !== "AR") return "Shipment type must be DR or AR.";
  if (!/^\d+$/.test(s.shipment)) return "Shipment number must be digits only.";
  if (s.unit !== "CTN" && s.unit !== "PCS") return "Quantity unit must be CTN or PCS.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) return "Pick a date.";
  for (const k of ["tw", "pw", "nw"] as const) {
    if (!/^\d+(\.\d+)?$/.test(s[k])) return "Weights must be positive numbers.";
  }
  return null;
}
