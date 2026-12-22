"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { MARKS } from "./marks";

type Shipment = {
  dr: string;
  date: string;
  mark: string;
  ctn: string;
  tw: string;
  pw: string;
  nw: string;
  shop: string;
  item: string;
};

const EMPTY: Shipment = {
  dr: "",
  date: "",
  mark: "",
  ctn: "",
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

/** dd/mm/yyyy (or dd-mm-yy, dd.mm.yyyy) from a message -> yyyy-mm-dd. */
function toIso(text: string) {
  const m = text.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (!m) return "";
  const y = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

/** yyyy-mm-dd -> dd/mm/yyyy for the label and QR code. */
function showDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : "";
}

const num = (s: string) => s.replace(/kgs?/i, "").trim();

/** Reads a pasted chat message (one value per line) into the form fields. */
function parseMessage(text: string): Shipment {
  const out = { ...EMPTY };
  const rest: string[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\*/g, "").trim();
    if (!line || /^[^\s:]+:$/.test(line) || /photo/i.test(line)) continue;

    let m: RegExpMatchArray | null;
    if ((m = line.match(/^DR\s*[-#:]?\s*(\w+)$/i))) out.dr = m[1];
    else if ((m = line.match(/^DATE\s*:?\s*(.+)$/i))) out.date = toIso(m[1]);
    else if ((m = line.match(/^(TL|EM|MO)\s*[-#:]?\s*(\d+(?:-\d+)?)$/i)))
      out.mark = (m[1] + m[2]).toUpperCase();
    else if ((m = line.match(/^CTNS?\s*:?\s*(.+)$/i))) out.ctn = m[1];
    else if ((m = line.match(/^TW\s*:?\s*(.+)$/i))) out.tw = num(m[1]);
    else if ((m = line.match(/^PW\s*:?\s*(.+)$/i))) out.pw = num(m[1]);
    else if ((m = line.match(/^NW\s*:?\s*(.+)$/i))) out.nw = num(m[1]);
    else if ((m = line.match(/^SHOP\s*:?\s*(.+)$/i))) out.shop = m[1];
    else rest.push(line);
  }

  out.item = rest.join(" ");
  if (!out.date) out.date = today();
  return out;
}

function qrText(s: Shipment) {
  const kg = (v: string) => (v ? `${v} KG` : "");
  return [
    "KARAM ALARAB",
    `DR${s.dr}`,
    `DATE ${showDate(s.date)}`,
    s.mark,
    `CTN ${s.ctn}`,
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
  { key: "dr", label: "DR No.", hint: "1285" },
  { key: "date", label: "Date", hint: "", type: "date" },
  { key: "mark", label: "Customer mark", hint: "EM5550" },
  { key: "ctn", label: "Cartons (CTN)", hint: "102" },
  { key: "tw", label: "Total weight (KG)", hint: "2477" },
  { key: "pw", label: "Pallet weight (KG)", hint: "69" },
  { key: "nw", label: "Net weight (KG)", hint: "2408" },
  { key: "shop", label: "Shop", hint: "STERLING (EMAROSS)" },
  { key: "item", label: "Item", hint: "PERFUME", wide: true },
];

export default function Home() {
  const [pasted, setPasted] = useState("");
  const [s, setS] = useState<Shipment>(EMPTY);
  const [logoOk, setLogoOk] = useState(true);

  // Set on the client so the date is the user's "today", not the build's.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-only default
    setS((prev) => (prev.date ? prev : { ...prev, date: today() }));
  }, []);

  const set = (key: keyof Shipment, value: string) =>
    setS((prev) => {
      const next = { ...prev, [key]: value };
      // Net weight follows total − pallet unless it is being typed directly.
      if (key === "tw" || key === "pw") {
        const tw = parseFloat(next.tw);
        const pw = parseFloat(next.pw);
        if (!isNaN(tw) && !isNaN(pw)) next.nw = String(+(tw - pw).toFixed(2));
      }
      return next;
    });

  const hasData = Object.entries(s).some(([k, v]) => k !== "date" && v);
  const kg = (v: string) => (v ? `${v} KG` : "—");

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6 lg:flex-row lg:items-start">
      <section className="no-print flex-1 space-y-5">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight">Shipment label</h1>
          <p className="text-sm text-stone-600">
            Paste the message or fill the fields, then print. Nothing is saved.
          </p>
        </header>

        <div className="space-y-2">
          <label htmlFor="paste" className="text-sm font-medium">
            Paste message
          </label>
          <textarea
            id="paste"
            rows={6}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={"DR1285\nDATE 22/12/2026\nEM5550\nCTN 102\nTW 2477 KG\n…"}
            className="w-full rounded-lg border border-stone-300 bg-white p-3 font-mono text-sm outline-none focus:border-stone-900"
          />
          <button
            type="button"
            onClick={() => setS(parseMessage(pasted))}
            disabled={!pasted.trim()}
            className="rounded-lg border border-stone-900 px-4 py-2 text-sm font-medium hover:bg-stone-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Fill fields from message
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
              <label htmlFor={f.key} className="mb-1 block text-sm font-medium">
                {f.label}
              </label>
              {f.key === "mark" ? (
                <MarkPicker id={f.key} value={s.mark} onChange={(v) => set("mark", v)} placeholder={f.hint} />
              ) : (
                <input
                  id={f.key}
                  type={f.type ?? "text"}
                  value={s[f.key]}
                  onChange={(e) => set(f.key, e.target.value)}
                  placeholder={f.hint}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-900"
                />
              )}
            </div>
          ))}
        </div>

        {s.mark && !MARKS.includes(s.mark) && (
          <p className="text-sm text-amber-700">
            {s.mark} is not in the known marks list. Check it for a typing mistake.
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!hasData}
            className="rounded-lg bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Print label
          </button>
          <button
            type="button"
            onClick={() => {
              setS({ ...EMPTY, date: today() });
              setPasted("");
            }}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-stone-600 hover:text-stone-900"
          >
            Clear
          </button>
        </div>
      </section>

      <section className="label mx-auto w-[100mm] shrink-0 border-2 border-black bg-white text-black shadow-xl">
        <div className="flex items-center gap-3 border-b-2 border-black p-3">
          {logoOk && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/logo.png"
              alt=""
              onError={() => setLogoOk(false)}
              className="h-14 w-auto max-w-[40%] object-contain"
            />
          )}
          <div className="text-xl leading-tight font-bold tracking-wide">KARAM ALARAB</div>
        </div>

        <div className="grid grid-cols-2 border-b-2 border-black">
          <Cell label="DR" value={s.dr ? `DR${s.dr}` : "—"} big />
          <Cell label="Mark" value={s.mark || "—"} big left />
        </div>

        <div className="grid grid-cols-2 border-b-2 border-black">
          <Cell label="Date" value={showDate(s.date) || "—"} />
          <Cell label="CTN" value={s.ctn || "—"} left />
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

        <div className="flex justify-center p-4">
          {/* Level H keeps the code readable with the centre covered by the K. */}
          <div className="relative">
            <QRCodeSVG value={qrText(s)} size={200} level="H" marginSize={0} />
            <div className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center bg-white text-4xl leading-none font-black">
              K
            </div>
          </div>
        </div>
      </section>
    </main>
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
