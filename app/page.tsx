import { Suspense } from "react";
import { currentUser } from "@/lib/auth";
import { getLabel } from "@/lib/label-store";
import { SignedOut } from "./gate";
import { LabelEditor } from "./label-editor";
import { TopBar } from "./top-bar";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const user = await currentUser();
  if (!user) return <SignedOut />;

  // /?code=… opens a stored label for editing or reprinting.
  const { code } = await searchParams;
  const initial = typeof code === "string" ? getLabel(code) : null;

  return (
    <>
      <TopBar user={user} />
      <LabelEditor key={initial?.code ?? "new"} initial={initial} />
    </>
  );
}
