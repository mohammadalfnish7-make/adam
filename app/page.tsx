"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import JsBarcode from "jsbarcode";
import { MARKS } from "./marks";

type Shipment = {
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

const EMPTY: Shipment = {
  prefix: "DR",
  shipment: "",
  date: "",
  mark: "",
  ctn: "",
  unit: "CTN",
  tw: "",
  pw: "",
  nw: "",
  shop: "",
  item: "",
};

/** Today as yyyy-mm-dd in local time (the format a date input uses). */
function today() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** yyyy-mm-dd -> dd/mm/yyyy for the label and QR code. */
function showDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : "";
}

/** A weight is always a positive number: keeps digits and one decimal point, drops "-", "KG" and the rest. */
const num = (s: string) => {
  const [whole, ...dec] = s.replace(",", ".").replace(/[^\d.]/g, "").split(".");
  return dec.length ? `${whole}.${dec.join("")}` : whole;
};

/** Net weight = total − pallet (never below 0). Empty when there is no total weight. */
function netWeight(tw: string, pw: string) {
  const t = parseFloat(tw);
  if (isNaN(t)) return "";
  return String(+Math.max(0, t - (parseFloat(pw) || 0)).toFixed(2));
}

/** Short key for the barcode: shipment + mark, e.g. DR1285-EM5550. Only filled when both are known. */
const shipmentNo = (s: Shipment) => (s.shipment ? `${s.prefix}${s.shipment}` : "");

function barcodeText(s: Shipment) {
  return s.shipment && s.mark ? `${shipmentNo(s)}-${s.mark}` : "";
}

function qrText(s: Shipment) {
  const kg = (v: string) => (v ? `${v} KG` : "");
  return [
    "KARAM ALARAB",
    shipmentNo(s),
    `DATE ${showDate(s.date)}`,
    s.mark,
    `${s.unit} ${s.ctn}`,
    `TW ${kg(s.tw)}`,
    `PW ${kg(s.pw)}`,
    `NW ${kg(s.nw)}`,
    `SHOP ${s.shop}`,
    s.item,
  ]
    .filter(Boolean)
    .join("\n");
}

const FIELDS: { key: keyof Shipment; label: string; hint: string; wide?: boolean; type?: string }[] = [
  { key: "shipment", label: "Shipment no.", hint: "1285" },
  { key: "date", label: "Date", hint: "", type: "date" },
  { key: "mark", label: "Customer mark", hint: "EM5550" },
  { key: "ctn", label: "Quantity", hint: "102" },
  { key: "tw", label: "Total weight (KG)", hint: "2477" },
  { key: "pw", label: "Pallet weight (KG)", hint: "69" },
  { key: "nw", label: "Net weight (KG)", hint: "2408" },
  { key: "shop", label: "Shop", hint: "STERLING (EMAROSS)" },
  { key: "item", label: "Item", hint: "PERFUME", wide: true },
];

export default function Home() {
  const [s, setS] = useState<Shipment>(EMPTY);
  const [logoOk, setLogoOk] = useState(true);

  // Set on the client so the date is the user's "today", not the build's.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only default
    setS((prev) => (prev.date ? prev : { ...prev, date: today() }));
  }, []);

  const set = (key: keyof Shipment, value: string) =>
    setS((prev) => {
      const weight = key === "tw" || key === "pw" || key === "nw";
      const next = { ...prev, [key]: weight ? num(value) : value };
      // Any change to total or pallet weight recalculates the net weight.
      if (key === "tw" || key === "pw") next.nw = netWeight(next.tw, next.pw);
      return next;
    });

  /** Prints the QR code alone: the page is marked for the print, then unmarked when the dialog closes. */
  const printQrOnly = () => {
    document.body.classList.add("qr-only");
    window.addEventListener("afterprint", () => document.body.classList.remove("qr-only"), { once: true });
    window.print();
  };

  // Printing needs every field filled.
  const missing = FIELDS.filter((f) => !s[f.key].trim()).map((f) => f.label);
  const ready = missing.length === 0;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6 lg:flex-row lg:items-start">
      <section className="no-print flex-1 space-y-5">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Shipment label</h1>
          <p className="text-sm text-stone-600">
            Fill every field, then print. Nothing is saved.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
              <label htmlFor={f.key} className="mb-1 block text-sm font-medium">
                {f.label}
              </label>
              {f.key === "mark" ? (
                <MarkPicker id={f.key} value={s.mark} onChange={(v) => set("mark", v)} placeholder={f.hint} />
              ) : f.key === "shipment" ? (
                <div className="flex gap-2">
                  <select
                    aria-label="Shipment type"
                    value={s.prefix}
                    onChange={(e) => set("prefix", e.target.value)}
                    className="rounded-lg border border-stone-300 bg-white px-2 py-2 text-sm outline-none focus:border-stone-900"
                  >
                    <option value="DR">DR</option>
                    <option value="AR">AR</option>
                  </select>
                  <input
                    id={f.key}
                    inputMode="numeric"
                    value={s.shipment}
                    onChange={(e) => set("shipment", e.target.value.replace(/\D/g, ""))}
                    placeholder={f.hint}
                    className="w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900"
                  />
                </div>
              ) : f.key === "ctn" ? (
                <div className="flex gap-2">
                  <input
                    id={f.key}
                    inputMode="numeric"
                    value={s.ctn}
                    onChange={(e) => set("ctn", e.target.value)}
                    placeholder={f.hint}
                    className="w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900"
                  />
                  <select
                    aria-label="Quantity unit"
                    value={s.unit}
                    onChange={(e) => set("unit", e.target.value)}
                    className="rounded-lg border border-stone-300 bg-white px-2 py-2 text-sm outline-none focus:border-stone-900"
                  >
                    <option value="CTN">CTN</option>
                    <option value="PCS">PCS</option>
                  </select>
                </div>
              ) : (
                <input
                  id={f.key}
                  type={f.type ?? "text"}
                  inputMode={f.key === "tw" || f.key === "pw" || f.key === "nw" ? "decimal" : undefined}
                  value={s[f.key]}
                  onChange={(e) => set(f.key, e.target.value)}
                  placeholder={f.hint}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900"
                />
              )}
            </div>
          ))}
        </div>

        {parseFloat(s.pw) > parseFloat(s.tw) && (
          <p className="text-sm text-amber-700">Pallet weight is more than the total weight. Check both values.</p>
        )}
        {s.mark && !MARKS.includes(s.mark) && (
          <p className="text-sm text-amber-700">
            {s.mark} is not in the known marks list. Check it for a typing mistake.
          </p>
        )}

        {!ready && <p className="text-sm text-stone-600">To print, fill: {missing.join(", ")}.</p>}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!ready}
            className="rounded-lg bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Print label
          </button>
          <button
            type="button"
            onClick={printQrOnly}
            disabled={!ready}
            className="rounded-lg border border-stone-900 px-6 py-2.5 text-sm font-semibold hover:bg-stone-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Print QR code only
          </button>
          <button
            type="button"
            onClick={() => {
              setS({ ...EMPTY, date: today() });
            }}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-stone-600 hover:text-stone-900"
          >
            Clear
          </button>
        </div>
      </section>

      <Label s={s} logoOk={logoOk} onLogoError={() => setLogoOk(false)} ready={ready} />
    </main>
  );
}

function Label({
  s,
  logoOk,
  onLogoError,
  ready,
}: {
  s: Shipment;
  logoOk: boolean;
  onLogoError: () => void;
  /** False while fields are missing: the label then stays off paper, even with the browser's own print. */
  ready: boolean;
}) {
  const kg = (v: string) => (v ? `${v} KG` : "—");
  return (
    <section
      className={`label mx-auto w-[100mm] shrink-0 border-2 border-black bg-white text-black shadow-xl ${ready ? "" : "no-print"}`}
    >
      <div className="flex items-center gap-3 border-b-2 border-black p-3">
        {logoOk && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/logo.png"
            alt=""
            onError={onLogoError}
            className="h-14 w-auto max-w-[40%] object-contain"
          />
        )}
        <div className="text-xl leading-tight font-bold tracking-wide">KARAM ALARAB</div>
      </div>

      <div className="grid grid-cols-2 border-b-2 border-black">
        <Cell label="Shipment" value={shipmentNo(s) || "—"} big />
        <Cell label="Mark" value={s.mark || "—"} big left />
      </div>

      <div className="grid grid-cols-2 border-b-2 border-black">
        <Cell label="Date" value={showDate(s.date) || "—"} />
        <Cell label={s.unit} value={s.ctn || "—"} left />
      </div>

      <div className="grid grid-cols-3 border-b-2 border-black">
        <Cell label="TW" value={kg(s.tw)} />
        <Cell label="PW" value={kg(s.pw)} left />
        <Cell label="NW" value={kg(s.nw)} left />
      </div>

      <div className="border-b-2 border-black">
        <Cell label="Shop" value={s.shop || "—"} />
      </div>
      <div className="border-b-2 border-black">
        <Cell label="Item" value={s.item || "—"} />
      </div>

      {/* Level H keeps the code readable with the centre covered by the K. */}
      <div className="qr-block flex justify-center border-b-2 border-black p-3">
        <div className="relative">
          <QRCodeSVG value={qrText(s)} size={150} level="H" marginSize={0} />
          <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-white text-3xl leading-none font-black">
            K
          </div>
        </div>
      </div>

      {/* Barcode last, at the bottom of the label, as on a standard logistic label. */}
      <Barcode value={barcodeText(s)} />
    </section>
  );
}

/** Width of the narrowest bar. 0.4 mm reads reliably with handheld scanners and fits a 100 mm label. */
const BAR_MM = 0.4;

/** Code 128 barcode of the short key, with the same text printed underneath. */
function Barcode({ value }: { value: string }) {
  let bits = "";
  if (value) {
    try {
      const out: { encodings?: { data: string }[] } = {};
      JsBarcode(out, value, { format: "CODE128" });
      bits = (out.encodings ?? []).map((e) => e.data).join("");
    } catch {
      // Characters Code 128 cannot hold (for example Arabic letters): no barcode is drawn.
    }
  }

  if (!bits) {
    return <div className="px-3 py-4 text-center text-xs">Barcode appears when shipment no. and mark are filled</div>;
  }

  // Merge neighbouring black modules into one bar each.
  const bars: { x: number; w: number }[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== "1") continue;
    const last = bars[bars.length - 1];
    if (last && last.x + last.w === i) last.w++;
    else bars.push({ x: i, w: 1 });
  }

  return (
    // 6.5 mm of empty space on each side is the quiet zone a scanner needs.
    <div className="flex flex-col items-center px-[6.5mm] py-3">
      <svg
        viewBox={`0 0 ${bits.length} 1`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{ width: `${bits.length * BAR_MM}mm`, height: "20mm" }}
        role="img"
        aria-label={`Barcode ${value}`}
      >
        {bars.map((b) => (
          <rect key={b.x} x={b.x} y={0} width={b.w} height={1} fill="#000" />
        ))}
      </svg>
      <div className="mt-1 font-mono text-sm font-bold tracking-widest">{value}</div>
    </div>
  );
}

function Cell({
  label,
  value,
  big,
  left,
}: {
  label: string;
  value: string;
  big?: boolean;
  left?: boolean;
}) {
  return (
    <div className={`min-w-0 px-3 py-1.5 ${left ? "border-l-2 border-black" : ""}`}>
      <div className="text-[9px] font-semibold tracking-widest uppercase">{label}</div>
      <div className={`font-bold break-words ${big ? "text-2xl" : "text-base"}`}>{value}</div>
    </div>
  );
}

/** Searchable mark field: type any part of a mark, pick from a list that shows 5 rows and scrolls. */
function MarkPicker({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const matches = value ? MARKS.filter((m) => m.includes(value)) : MARKS;

  const pick = (m: string) => {
    onChange(m);
    setOpen(false);
  };

  const move = (to: number) => {
    setActive(to);
    listRef.current?.children[to]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value.toUpperCase().replace(/\s/g, ""));
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) setOpen(true);
            else move(Math.min(active + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            move(Math.max(active - 1, 0));
          } else if (e.key === "Enter" && open && matches[active]) {
            e.preventDefault();
            pick(matches[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900"
      />
      {open && (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          className="absolute z-10 mt-1 max-h-[180px] w-full overflow-y-auto rounded-lg border border-stone-300 bg-white shadow-lg"
        >
          {matches.length === 0 && <li className="flex h-9 items-center px-3 text-sm text-stone-500">No matching mark</li>}
          {matches.map((m, i) => (
            <li
              key={m}
              role="option"
              aria-selected={i === active}
              // mousedown, not click, so the pick lands before the input's blur closes the list
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex h-9 cursor-pointer items-center px-3 font-mono text-sm ${
                i === active ? "bg-stone-900 text-white" : ""
              }`}
            >
              {m}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
