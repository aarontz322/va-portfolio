import type { MetadataRoute } from "next";
import { emailProjects, industries, portfolioProjects } from "@/lib/portfolio-projects";
import { siteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/portfolio",
    "/nova",
    ...Object.keys(industries).map(key => "/portfolio/" + key),
    ...portfolioProjects.map(project => "/work/" + project.slug),
    ...emailProjects.map(email => "/work/" + email.slug),
  ];
  return paths.map(path => ({ url: siteUrl(path) }));
}
