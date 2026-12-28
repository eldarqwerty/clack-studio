import { page } from "@/lib/seo";
import { published } from "@/lib/published";
import Gallery from "./Gallery";
type Props = { searchParams: Promise<Record<string, string | string[]>> };
export async function generateMetadata({ searchParams }: Props) {
  const b = await published((await searchParams).build);
  if (!b)
    return page(
      "Gallery | CLACK",
      "Browse mechanical keyboards made in CLACK and customize your own copy.",
    );
  return page(
    b.name + " | CLACK",
    `A ${b.config.size} keyboard by ${b.author} with ${b.config.switch} switches. Open it in 3D.`,
    "/og?" + new URLSearchParams({ build: b.id, v: String(b.version) }),
  );
}
export default function Page() {
  return <Gallery />;
}
