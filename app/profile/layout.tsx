import { page } from "@/lib/seo";
export const metadata = page(
  "Profile | CLACK",
  "Your saved keyboard builds and typing results.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
