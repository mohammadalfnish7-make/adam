"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import JsBarcode from "jsbarcode";
import { SHIPMENT_KEYS, shipmentNo, showDate, type SavedLabel, type Shipment } from "@/lib/labels";
import { recordPrint, saveLabel } from "./actions";
import { MARKS } from "./marks";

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

const pick = (l: Shipment) => Object.fromEntries(SHIPMENT_KEYS.map((k) => [k, l[k]])) as Shipment;
const same = (a: Shipment, b: Shipment) => SHIPMENT_KEYS.every((k) => a[k].trim() === b[k].trim());

const noSubscribe = () => () => {};

export function LabelEditor({ initial }: { initial: SavedLabel | null }) {
  const [s, setS] = useState<Shipment>(initial ? pick(initial) : EMPTY);
  // The stored record behind this label: its code, what was last saved, and how often it was printed.
  const [code, setCode] = useState<string | null>(initial?.code ?? null);
  const [saved, setSaved] = useState<Shipment | null>(initial ? pick(initial) : null);
  const [printCount, setPrintCount] = useState(initial?.printCount ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logoOk, setLogoOk] = useState(true);

  // The QR code links to this site, whatever address it is served from.
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => "",
  );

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

  // Printing needs every field filled.
  const missing = FIELDS.filter((f) => !s[f.key].trim()).map((f) => f.label);
  const ready = missing.length === 0;
  // Edited since the last save: the next print stores the changes first.
  const dirty = saved !== null && !same(s, saved);

  /** Stores the label (new record or changes), counts the print, then opens the print dialog. */
  const print = async (qrOnly: boolean) => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      let current = code;
      if (!current || dirty) {
        const res = await saveLabel(current, s);
        if ("error" in res) return setError(res.error);
        current = res.code;
      }
      const counted = await recordPrint(current);
      if ("error" in counted) return setError(counted.error);

      // The label must show the stored code before the print dialog opens.
      const record = current;
      flushSync(() => {
        setCode(record);
        setSaved(s);
        setPrintCount(counted.printCount);
      });
      window.history.replaceState(null, "", `/?code=${record}`);

      if (qrOnly) {
        document.body.classList.add("qr-only");
        window.addEventListener("afterprint", () => document.body.classList.remove("qr-only"), { once: true });
      }
      window.print();
    } catch {
      setError("Could not reach the server. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const startNew = () => {
    setS({ ...EMPTY, date: today() });
    setCode(null);
    setSaved(null);
    setPrintCount(0);
    setError("");
    window.history.replaceState(null, "", "/");
  };

  const needsSave = !code || dirty;
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6 lg:flex-row lg:items-start">
      <section className="no-print flex-1 space-y-5">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Shipment label</h1>
          <p className="text-sm text-stone-600">
            Fill every field, then print. The label is stored, and its QR code opens the record for signed-in staff only.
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
        {code && (
          <p className="text-sm text-stone-600">
            Record <span className="font-mono font-semibold">{code}</span> · printed {printCount}{" "}
            {printCount === 1 ? "time" : "times"}
            {dirty && " · changed since the last save; printing saves the changes"}
          </p>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => print(false)}
            disabled={!ready || busy}
            className="rounded-lg bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {needsSave ? "Save and print label" : "Print label"}
          </button>
          <button
            type="button"
            onClick={() => print(true)}
            disabled={!ready || busy}
            className="rounded-lg border border-stone-900 px-6 py-2.5 text-sm font-semibold hover:bg-stone-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {needsSave ? "Save and print QR code only" : "Print QR code only"}
          </button>
          <button
            type="button"
            onClick={startNew}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-stone-600 hover:text-stone-900"
          >
            New label
          </button>
        </div>
      </section>

      <Label
        s={s}
        code={code}
        link={code && origin ? `${origin}/r/${code}` : ""}
        logoOk={logoOk}
        onLogoError={() => setLogoOk(false)}
        ready={ready && !needsSave}
      />
    </main>
  );
}

function Label({
  s,
  code,
  link,
  logoOk,
  onLogoError,
  ready,
}: {
  s: Shipment;
  /** Record code once the label is stored; the barcode carries it. */
  code: string | null;
  /** Address the QR code opens. Empty until the label is stored. */
  link: string;
  logoOk: boolean;
  onLogoError: () => void;
  /** False while fields are missing or unsaved: the label then stays off paper, even with the browser's own print. */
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
        {link ? (
          <div className="relative">
            {/* Only the record link: the details open on the site, for signed-in staff. */}
            <QRCodeSVG value={link} size={150} level="H" marginSize={0} />
            <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-white text-3xl leading-none font-black">
              K
            </div>
          </div>
        ) : (
          <div className="flex h-[150px] w-[150px] items-center justify-center border border-dashed border-stone-400 p-3 text-center text-xs">
            QR code appears when the label is saved
          </div>
        )}
      </div>

      {/* Barcode last, at the bottom of the label, as on a standard logistic label. */}
      <Barcode value={code ?? ""} />
    </section>
  );
}

/** Width of the narrowest bar. 0.4 mm reads reliably with handheld scanners and fits a 100 mm label. */
const BAR_MM = 0.4;

/** Code 128 barcode of the record code, with the same text printed underneath. */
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
    return <div className="px-3 py-4 text-center text-xs">Barcode appears when the label is saved</div>;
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
