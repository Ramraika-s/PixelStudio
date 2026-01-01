/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: process.env.SITE_URL || 'https://pixel-studio.dev',
  generateRobotsTxt: true,
  // Exclude the category pages from the main sitemap, as they will be generated below
  exclude: ['/category/*'],
  // Custom transform to generate individual sitemap entries for each category
  transform: async (config, path) => {
    // These are the static slugs for your categories
    const categorySlugs = [
      'converters',
      'resizers-compressors',
      'editors-manipulators',
      'ai-tools',
      'developer-data',
      'fun-social',
    ];

    // Default transformation for all paths
    const defaultTransform = {
      loc: path,
      changefreq: config.changefreq,
      priority: config.priority,
      lastmod: config.autoLastmod ? new Date().toISOString() : undefined,
    };
    
    // Create additional sitemap entries for each category page
    if (path === '/') {
       const categoryPaths = categorySlugs.map(slug => ({
        loc: `/category/${slug}`,
        changefreq: 'weekly',
        priority: 0.7,
        lastmod: config.autoLastmod ? new Date().toISOString() : undefined,
      }));
      return [defaultTransform, ...categoryPaths];
    }
    
    return defaultTransform;
  },
};
