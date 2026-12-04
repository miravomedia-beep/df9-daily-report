// Where the form sends reports.
// GitHub Pages + Cloudflare Worker: paste your Worker address, e.g. "https://df9-daily-report.yourname.workers.dev"
// Whole repo on Vercel: use "/api/submit"
window.DF9_CONFIG = {
  apiUrl: "PASTE_YOUR_WORKER_URL_HERE"
};
