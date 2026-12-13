/** @type {import('next').NextConfig} */

// The AI Prompt Hackathon is a separate product (repo evobulgarevo/ai-prompt-hackathon,
// Vercel project "ai-prompt-hackathon"). app.boffo.ai/ai-prompt-hackathon is forwarded
// to it, so both products share the domain and the sign-in.
const HACKATHON_ORIGIN =
  process.env.HACKATHON_ORIGIN || "https://ai-prompt-hackathon-evobulgarevo-9000s-projects.vercel.app";

const nextConfig = {
  reactStrictMode: true,
  // Old paths from earlier versions of the app, so bookmarks and open tabs still work.
  async redirects() {
    return [
      { source: "/initiatives/:path*", destination: "/work", permanent: false },
      { source: "/feed", destination: "/activity", permanent: false },
      { source: "/kanban", destination: "/sprints?view=board", permanent: false },
      { source: "/board", destination: "/sprints?view=board", permanent: false },
      { source: "/docs/:path+", destination: "/docs", permanent: false },
      { source: "/notes", destination: "/docs", permanent: false },
      { source: "/prds", destination: "/docs", permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: "/ai-prompt-hackathon", destination: `${HACKATHON_ORIGIN}/ai-prompt-hackathon` },
      { source: "/ai-prompt-hackathon/:path*", destination: `${HACKATHON_ORIGIN}/ai-prompt-hackathon/:path*` },
    ];
  },
};

export default nextConfig;
