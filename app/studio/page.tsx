import { page } from "@/lib/seo";
import { readDesign, readName } from "@/lib/link";
import Studio from "./Studio";
type Props = { searchParams: Promise<Record<string, string | string[]>> };
export async function generateMetadata({ searchParams }: Props) {
  const { d, n } = await searchParams;
  const c = readDesign(d);
  if (!c)
    return page(
      "Studio | CLACK",
      "Build a custom mechanical keyboard in live 3D: case, keycaps, switches and light.",
    );
  const name = readName(n) || "Shared keyboard";
  return page(
    name + " | CLACK",
    `A ${c.size} keyboard with ${c.switch} switches. Open it in 3D and make your own copy.`,
    "/og?" + new URLSearchParams({ d: d as string, n: name }),
  );
}
export default function Page() {
  return <Studio />;
}
