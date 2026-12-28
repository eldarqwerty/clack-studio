import { GeistSans } from "geist/font/sans";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/cyrillic-500.css";
import "./style.css";
import "./v2.css";
import { page } from "@/lib/seo";
import Header from "@/components/Header";
export const metadata = page(
  "CLACK | Design your own keyboard",
  "Design, play and share a custom mechanical keyboard in a live 3D studio.",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning lang="en" className={GeistSans.variable}>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('clack-theme')||'light'}catch{}",
          }}
        />
        <Header />
        {children}
      </body>
    </html>
  );
}
