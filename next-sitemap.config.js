/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: process.env.SITE_URL || 'https://pixelstudiotools.vercel.app',
  generateRobotsTxt: true,
  // Include all routes in the sitemap
  transform: async (config, path) => {
    const defaultTransform = {
      loc: path,
      changefreq: config.changefreq,
      priority: config.priority,
      lastmod: config.autoLastmod ? new Date().toISOString() : undefined,
    };

    return defaultTransform;
  },
  // Optionally, you can add additional paths manually if needed
  additionalPaths: async (config) => {
    return [
      { loc: '/privacy-policy', changefreq: 'yearly', priority: 0.5 },
      { loc: '/terms-and-conditions', changefreq: 'yearly', priority: 0.5 },
    ];
  },
};
