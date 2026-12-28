import { page } from "@/lib/seo";
export const metadata = page(
  "Sound Lab | CLACK",
  "Compare the sound of mechanical switches on your own keyboard.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
