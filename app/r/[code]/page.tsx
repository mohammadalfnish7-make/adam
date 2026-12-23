import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { currentUser } from "@/lib/auth";
import { getLabel } from "@/lib/label-store";
import { shipmentNo, showDate } from "@/lib/labels";
import { SignedOut } from "../../gate";
import { TopBar } from "../../top-bar";

// Scanned links must never end up in a search engine.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Where a label's QR code leads. Signed-in staff see the record; anyone else sees only the sign-in form. */
export default function RecordPage({ params }: PageProps<"/r/[code]">) {
  return (
    <Suspense fallback={null}>
      <Record params={params} />
    </Suspense>
  );
}

async function Record({ params }: Pick<PageProps<"/r/[code]">, "params">) {
  const user = await currentUser();
  // Same answer for every code, real or not, so nothing can be learned by trying codes.
  if (!user) return <SignedOut />;

  const { code } = await params;
  const label = getLabel(code);

  return (
    <>
      <TopBar user={user} />
      <main className="mx-auto w-full max-w-2xl space-y-6 p-6">
        {!label ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">No record found</h1>
            <p className="text-sm text-stone-600">There is no label with the code {code.toUpperCase()}.</p>
          </>
        ) : (
          <>
            <header>
              <h1 className="text-2xl font-semibold tracking-tight">
                {shipmentNo(label)} · {label.mark}
              </h1>
              <p className="font-mono text-sm text-stone-600">Record {label.code}</p>
            </header>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border border-stone-300 bg-white p-5 sm:grid-cols-3">
              <Item label="Shipment" value={shipmentNo(label)} />
              <Item label="Customer mark" value={label.mark} />
              <Item label="Date" value={showDate(label.date)} />
              <Item label="Quantity" value={`${label.ctn} ${label.unit}`} />
              <Item label="Total weight" value={`${label.tw} KG`} />
              <Item label="Pallet weight" value={`${label.pw} KG`} />
              <Item label="Net weight" value={`${label.nw} KG`} />
              <Item label="Shop" value={label.shop} />
              <Item label="Item" value={label.item} />
            </dl>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
              <Item label="Printed" value={`${label.printCount} ${label.printCount === 1 ? "time" : "times"}`} />
              <Item label="Last printed" value={label.lastPrintedAt ? `${label.lastPrintedAt} UTC` : "Never"} />
              <Item label="Created" value={`${label.createdAt} UTC by ${label.createdBy}`} />
              {label.updatedAt && <Item label="Last edited" value={`${label.updatedAt} UTC by ${label.updatedBy}`} />}
            </dl>

            <Link
              href={`/?code=${label.code}`}
              className="inline-block rounded-lg bg-stone-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-stone-700"
            >
              Edit or print again
            </Link>
          </>
        )}
      </main>
    </>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold tracking-widest text-stone-500 uppercase">{label}</dt>
      <dd className="font-semibold break-words">{value}</dd>
    </div>
  );
}
