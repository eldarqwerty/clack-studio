import type { Metadata } from "next";
// Titles and the picture that messengers show under a link.
export function page(
  title: string,
  description: string,
  image = "/og",
): Metadata {
  const images = [{ url: image, width: 1200, height: 630, alt: title }];
  return {
    title,
    description,
    openGraph: {
      type: "website",
      siteName: "CLACK",
      title,
      description,
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
