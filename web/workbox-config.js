// web/workbox-config.js
module.exports = {
  globDirectory: "dist/",
  globPatterns: ["**/*.{js,css,html,png,svg}"],
  swDest: "dist/sw.js",
  runtimeCaching: [
    {
      urlPattern: ({ url }) => url.pathname.startsWith("/api/"),
      handler: "NetworkFirst",
      options: { cacheName: "api-cache", networkTimeoutSeconds: 3 }
    }
  ]
};
