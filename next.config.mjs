/** @type {import('next').NextConfig} */
const P = "/product-one";

const nextConfig = {
  reactStrictMode: true,
  // Old paths, so bookmarks, open tabs and links in emails still work.
  async redirects() {
    return [
      // Older names for pages inside product one.
      { source: "/initiatives/:path*", destination: `${P}/work`, permanent: false },
      { source: "/feed", destination: `${P}/activity`, permanent: false },
      { source: "/kanban", destination: `${P}/sprints?view=board`, permanent: false },
      { source: "/board", destination: `${P}/sprints?view=board`, permanent: false },
      { source: "/docs/:path+", destination: `${P}/docs`, permanent: false },
      { source: "/notes", destination: `${P}/docs`, permanent: false },
      { source: "/prds", destination: `${P}/docs`, permanent: false },
      // Product one used to live at the top of the site; it now lives under /product-one.
      ...["activity", "requests", "work", "backlog", "sprints", "roadmap", "docs", "login"].map((p) => ({
        source: `/${p}`,
        destination: `${P}/${p}`,
        permanent: false,
      })),
      { source: "/portal/:path*", destination: `${P}/portal/:path*`, permanent: false },
    ];
  },
};

export default nextConfig;
