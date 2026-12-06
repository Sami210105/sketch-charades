const { createReadStream, readdirSync } = require("node:fs");
const { join } = require("node:path");

const types = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  jpeg: "image/jpeg",
  png: "image/png",
};

module.exports = function loadWeb(root) {
  const files = new Map([["/", { path: join(root, "index.html"), type: types.html }]]);
  for (const name of readdirSync(join(root, "assets"))) {
    const type = types[name.split(".").pop()];
    if (type) files.set("/assets/" + name, { path: join(root, "assets", name), type, hashed: true });
  }

  return function serveWeb(req, res) {
    if (req.method !== "GET" && req.method !== "HEAD") return false;
    const pathname = req.url.split("?")[0];
    if (pathname === "/health") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end("ok");
      return true;
    }
    const file = files.get(pathname);
    if (!file) return false;
    res.setHeader("Content-Type", file.type);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", file.hashed ? "public, max-age=31536000, immutable" : "no-cache");
    if (req.method === "HEAD") {
      res.end();
    } else {
      const stream = createReadStream(file.path);
      stream.on("error", () => res.destroy());
      res.on("close", () => stream.destroy());
      stream.pipe(res);
    }
    return true;
  };
};
