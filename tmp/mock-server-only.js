const Module = require("module");
const fs = require("fs");
const path = require("path");

// 1. Mock 'server-only' package
const originalRequire = Module.prototype.require;
Module.prototype.require = function (id) {
  if (id === "server-only") {
    return {};
  }
  return originalRequire.apply(this, arguments);
};

// 2. Load .env.local into process.env
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  envContent.split("\n").forEach((line) => {
    const cleanLine = line.trim();
    if (cleanLine && !cleanLine.startsWith("#")) {
      const parts = cleanLine.split("=");
      const key = parts[0].trim();
      const value = parts.slice(1).join("=").trim();
      process.env[key] = value;
    }
  });
  console.log("Loaded .env.local variables into process.env");
} else {
  console.warn("Warning: .env.local not found in current working directory");
}
