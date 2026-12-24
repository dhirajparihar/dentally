import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/privacy", "/terms"],
        disallow: ["/admin", "/dashboard", "/api/", "/book/"],
      },
    ],
    sitemap: "https://dentally.reline.me/sitemap.xml",
  };
}
