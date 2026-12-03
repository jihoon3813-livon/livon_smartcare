const { handleApiRequest } = require("../hoon/livon-smartcare-antigravity/server-api");

module.exports = async (req, res) => {
  try {
    const parsed = new URL(req.url || "/", "http://localhost");
    const subPath = parsed.searchParams.get("__api_path");
    if (subPath) {
      parsed.searchParams.delete("__api_path");
      const cleanSub = subPath.startsWith("/") ? subPath : "/" + subPath;
      const qs = parsed.searchParams.toString();
      req.url = "/api" + cleanSub + (qs ? "?" + qs : "");
    } else if (!parsed.pathname.startsWith("/api/")) {
      req.url = "/api" + (parsed.pathname.startsWith("/") ? parsed.pathname : "/" + parsed.pathname) + parsed.search;
    }
    await handleApiRequest(req, res);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ ok: false, error: err.message || "Server error" }));
  }
};
