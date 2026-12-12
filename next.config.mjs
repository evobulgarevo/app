/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Old paths from earlier versions of the app, so bookmarks and open tabs still work.
  async redirects() {
    return [
      { source: "/initiatives/:path*", destination: "/work", permanent: false },
      { source: "/feed", destination: "/activity", permanent: false },
      { source: "/kanban", destination: "/board", permanent: false },
      { source: "/notes", destination: "/docs", permanent: false },
      { source: "/prds", destination: "/docs", permanent: false },
    ];
  },
};

export default nextConfig;
