import { page } from "@/lib/seo";
export const metadata = page(
  "Typing Test | CLACK",
  "Test your typing speed in English or Russian on the keyboard you built.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
