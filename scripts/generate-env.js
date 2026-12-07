const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

// Generates public/env-config.js (and build/env-config.js when build exists)
// strictly from OS environment + .env* files using Create React App precedence.
const projectRoot = path.resolve(__dirname, "..");
const isProduction =
  process.env.NODE_ENV === "production" ||
  process.argv.includes("production") ||
  process.argv.includes("build");

const mode = isProduction ? "production" : process.env.NODE_ENV || "development";

// Ordered highest -> lowest priority because dotenv does not overwrite already-set keys
const envFiles = [
  `.env.${mode}.local`,
  mode !== "test" ? ".env.local" : null,
  `.env.${mode}`,
  ".env",
].filter(Boolean);

for (const fileName of envFiles) {
  const fullPath = path.join(projectRoot, fileName);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath });
  }
}

// Gather all REACT_APP_* variables purely from env (no hardcoded backend URLs in code)
const envConfig = {};
for (const key of Object.keys(process.env)) {
  if (key.startsWith("REACT_APP_")) {
    const val = String(process.env[key] ?? "").trim();
    if (val) {
      envConfig[key] = val;
    }
  }
}

if (!envConfig.REACT_APP_API_BASE_URL) {
  console.warn(
    `[generate-env] Warning: REACT_APP_API_BASE_URL is not set in ${envFiles.join(" / ")} or environment. Frontend will default to window.location.origin.`
  );
}

const fileContent = `// Auto-generated runtime environment configuration from .env / environment variables.
// Edit .env (dev) or .env.production / host env vars (production) instead of modifying code.
window.__ENV__ = Object.assign(window.__ENV__ || {}, ${JSON.stringify(
  envConfig,
  null,
  2
)});
`;

const targets = [path.join(projectRoot, "public", "env-config.js")];
if (fs.existsSync(path.join(projectRoot, "build"))) {
  targets.push(path.join(projectRoot, "build", "env-config.js"));
}

for (const target of targets) {
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, fileContent, "utf8");
    console.log(
      `[generate-env] Wrote runtime config to ${path.relative(projectRoot, target)} (${mode})`
    );
  } catch (err) {
    console.error(`[generate-env] Error writing to ${target}:`, err.message);
  }
}

// Ensure serve.json exists in build/ if build folder exists
const serveJsonSrc = path.join(projectRoot, "serve.json");
const serveJsonDest = path.join(projectRoot, "build", "serve.json");
if (fs.existsSync(serveJsonSrc) && fs.existsSync(path.join(projectRoot, "build"))) {
  try {
    fs.copyFileSync(serveJsonSrc, serveJsonDest);
  } catch (err) {}
}

console.log(
  `[generate-env] Active REACT_APP_API_BASE_URL: ${
    envConfig.REACT_APP_API_BASE_URL || "(not set — using browser origin)"
  }`
);
