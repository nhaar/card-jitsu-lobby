// dev server with live reload
module.exports = {
  // public/ first so edited HTML/CSS always win over stale copies in dist/
  // compiled JS comes from dist/
  server: {
    baseDir: ["public", "dist"],
    serveStaticOptions: { extensions: ["html"] }, // lets /room open room.html
  },
  files: ["dist/**/*.js", "public/**/*.{html,css,svg,json}"],
  port: 5500,
  open: false,
  notify: false,
  ghostMode: false,
};