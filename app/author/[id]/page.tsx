import { cache } from "react";
import { notFound } from "next/navigation";
import { page } from "@/lib/seo";
import { publishedBy } from "@/lib/published";
import Gallery from "@/app/gallery/Gallery";
// Builds are published and hidden all the time.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
const find = cache(publishedBy);
export async function generateMetadata({ params }: Props) {
  const author = await find((await params).id);
  if (!author)
    return page("Author | CLACK", "Mechanical keyboards made in CLACK.");
  const { id, name, count, latest } = author;
  return page(
    name + " | CLACK",
    `${count === 1 ? "1 keyboard" : count + " keyboards"} by ${name}. Open them in 3D and hear how they sound.`,
    "/og?" +
      new URLSearchParams({ author: id, v: `${latest.version}-${count}` }),
  );
}
export default async function Page({ params }: Props) {
  const author = await find((await params).id);
  if (!author) notFound();
  const { id, name, count } = author;
  return <Gallery key={id} author={{ id, name, count }} />;
}
