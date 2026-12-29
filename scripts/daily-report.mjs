#!/usr/bin/env node
/**
 * Daily Work Report Generator (.xlsx)
 *
 * Fetches git commits (and uncommitted working-tree changes when run for today)
 * for a given date, analyzes diffs to explain WHY files changed and WHAT
 * objective was achieved, and writes <YYYY-MM-DD>.xlsx into the repo root.
 *
 * Usage:
 *   npm run daily-report
 *   npm run daily-report -- 2026-12-28
 *   npm run daily-report -- --date=2026-12-28 --author="Ayush Bhagat"
 *   npm run daily-report -- --all
 *   npm run daily-report -- --out=reports/custom.xlsx
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// ---------------------------------------------------------------------------
// CLI & Date Helpers
// ---------------------------------------------------------------------------

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatLocalDate(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function formatLocalTime(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

function formatLocalDateTime(date = new Date()) {
  return `${formatLocalDate(date)} ${formatLocalTime(date)}`;
}

function parseArgs(argv) {
  const args = {
    date: null,
    author: null,
    allAuthors: false,
    out: null,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      args.help = true;
    } else if (arg === "--all" || arg === "--all-authors") {
      args.allAuthors = true;
    } else if (arg.startsWith("--date=")) {
      args.date = arg.slice("--date=".length).trim();
    } else if (arg === "--date" && argv[i + 1]) {
      args.date = argv[++i].trim();
    } else if (arg.startsWith("--author=")) {
      args.author = arg.slice("--author=".length).trim();
    } else if (arg === "--author" && argv[i + 1]) {
      args.author = argv[++i].trim();
    } else if (arg.startsWith("--out=")) {
      args.out = arg.slice("--out=".length).trim();
    } else if (arg === "--out" && argv[i + 1]) {
      args.out = argv[++i].trim();
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(arg) && !args.date) {
      args.date = arg;
    }
  }

  return args;
}

function printHelp() {
  console.log(`
Daily Work Report Generator (.xlsx)

Generates <YYYY-MM-DD>.xlsx in the repository root with three sheets:
  1. Summary       - KPIs, daily objective, and breakdown by module/area
  2. Commits       - Commit list, descriptions, objectives, and line counts
  3. File Changes  - Per-file reason for edit, objective achieved, and line counts

Usage:
  npm run daily-report                           Today's report
  npm run daily-report -- 2026-12-28             Report for a specific date
  npm run daily-report -- --date=2026-12-28      Same as above
  npm run daily-report -- --author="Your Name"   Filter commits by author name/email
  npm run daily-report -- --all                  Include all authors
  npm run daily-report -- --out=custom.xlsx      Custom output file path
`);
}

// ---------------------------------------------------------------------------
// Git Helpers
// ---------------------------------------------------------------------------

function git(args, cwd) {
  try {
    return execFileSync("git", ["-c", "core.quotepath=false", ...args], {
      cwd,
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return "";
  }
}

function getRepoRoot() {
  const out = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim();
  return path.resolve(out);
}

function getModuleArea(filePath) {
  const p = filePath.replace(/\\/g, "/");
  const parts = p.split("/");

  if (parts[0] === "ecommerce-backend") {
    if (parts[1] === "src" && parts[2] === "modules" && parts[3]) {
      return `Backend / ${parts[3]}`;
    }
    if (parts[1] === "src" && parts[2]) {
      return parts.length === 3 ? "Backend / app" : `Backend / ${parts[2]}`;
    }
    if (parts[1] === "prisma") {
      return "Backend / database (prisma)";
    }
    if (parts[1] === "tests") {
      return "Backend / tests";
    }
    return "Backend / root";
  }

  if (parts[0] === "ecommerce-frontend") {
    if (parts[1] === "src" && parts[2]) {
      return parts.length === 3 ? "Frontend / app" : `Frontend / ${parts[2]}`;
    }
    return "Frontend / root";
  }

  if (parts.length > 1) {
    return parts[0];
  }
  return "Root";
}

function statusLabel(code) {
  const ch = (code || "").trim().charAt(0).toUpperCase();
  switch (ch) {
    case "A":
      return "Added";
    case "M":
      return "Modified";
    case "D":
      return "Deleted";
    case "R":
      return "Renamed";
    case "C":
      return "Copied";
    case "T":
      return "Type Changed";
    case "?":
      return "Untracked";
    default:
      return code || "Modified";
  }
}

function readTextFileSafe(fullPath) {
  try {
    const stat = fs.statSync(fullPath);
    if (!stat.isFile() || stat.size > 2 * 1024 * 1024) return null;
    const buf = fs.readFileSync(fullPath);
    const sampleLen = Math.min(buf.length, 8192);
    for (let i = 0; i < sampleLen; i++) {
      if (buf[i] === 0) return null; // binary
    }
    return buf.toString("utf8");
  } catch {
    return null;
  }
}

function countLinesFromText(text) {
  if (!text || text.length === 0) return 0;
  const lines = text.split(/\r\n|\r|\n/);
  if (lines[lines.length - 1] === "") lines.pop();
  return lines.length;
}

function parseNameStatus(output) {
  const map = new Map();
  for (const rawLine of output.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cols = rawLine.split("\t");
    if (cols.length < 2) continue;
    const code = cols[0].trim();
    const filePath = cols.length >= 3 ? cols[2].trim() : cols[1].trim();
    map.set(filePath, statusLabel(code));
  }
  return map;
}

function parseNumstat(output, statusMap) {
  const files = [];
  for (const rawLine of output.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const cols = rawLine.split("\t");
    if (cols.length < 3) continue;
    const isBinary = cols[0] === "-" || cols[1] === "-";
    const added = isBinary ? 0 : parseInt(cols[0], 10) || 0;
    const deleted = isBinary ? 0 : parseInt(cols[1], 10) || 0;
    let filePath = cols[2].trim();
    if (filePath.includes("=>")) {
      const braceMatch = filePath.match(/^(.*)\{(.*) => (.*)\}(.*)$/);
      if (braceMatch) {
        filePath = `${braceMatch[1]}${braceMatch[3]}${braceMatch[4]}`.replace(/\/+/g, "/");
      } else {
        const parts = filePath.split("=>");
        filePath = parts[parts.length - 1].trim();
      }
    }
    const status = statusMap.get(filePath) || (isBinary ? "Binary Modified" : "Modified");
    files.push({
      filePath,
      area: getModuleArea(filePath),
      status: isBinary ? `${status} (binary)` : status,
      added,
      deleted,
      net: added - deleted,
    });
  }
  return files;
}

/**
 * Splits a unified git diff output into a Map<filePath, { addedLines: string[], removedLines: string[] }>.
 */
function splitDiffByFile(diffText) {
  const map = new Map();
  if (!diffText) return map;

  let currentFile = null;
  let current = null;

  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("diff --git ")) {
      const match = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
      currentFile = match ? match[2].trim() : null;
      if (currentFile) {
        current = { addedLines: [], removedLines: [] };
        map.set(currentFile, current);
      } else {
        current = null;
      }
      continue;
    }
    if (!current) continue;
    if (line.startsWith("+++ b/")) {
      const newPath = line.slice(6).trim();
      if (newPath && newPath !== currentFile) {
        currentFile = newPath;
        map.set(currentFile, current);
      }
      continue;
    }
    if (line.startsWith("+++ ") || line.startsWith("--- ") || line.startsWith("@@ ")) {
      continue;
    }
    if (line.startsWith("+")) {
      current.addedLines.push(line.slice(1));
    } else if (line.startsWith("-")) {
      current.removedLines.push(line.slice(1));
    }
  }

  return map;
}

// ---------------------------------------------------------------------------
// Diff & Content Analyzer — Explains WHY files changed & OBJECTIVE achieved
// ---------------------------------------------------------------------------

function uniq(arr, limit = 5) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const clean = String(item || "").trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

function humanizeName(filePath) {
  const base = path.basename(filePath).replace(/\.(ts|tsx|js|jsx|mjs|cjs|sql|json|prisma|md)$/i, "");
  return base
    .replace(/\.(controller|service|repository|routes|validation|dto|select|gateway|factory|types|utils|constants|test|spec)$/i, "")
    .replace(/[-_.]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
}

function formatList(items, suffix = "") {
  if (!items || items.length === 0) return "";
  return items.join(", ") + suffix;
}

function extractSignals(lines, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const base = path.basename(filePath).toLowerCase();
  const signals = {
    classes: [],
    functions: [],
    interfaces: [],
    types: [],
    enums: [],
    exports: [],
    routes: [],
    sqlTables: [],
    sqlAlters: [],
    sqlIndexes: [],
    prismaModels: [],
    prismaEnums: [],
    envVars: [],
    scripts: [],
    deps: [],
    testCount: 0,
    describeBlocks: [],
    headerSummary: "",
  };

  // Capture leading JSDoc/comment description for newly created files or big scripts
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const t = lines[i].trim();
    if (!t || t === "#!/usr/bin/env node" || t === "/**" || t === "/*") continue;
    if (t.startsWith("*")) {
      const cleaned = t.replace(/^\*+\s*/, "").trim();
      if (cleaned && !cleaned.startsWith("@") && !cleaned.startsWith("Usage:") && cleaned.length > 10) {
        signals.headerSummary = cleaned.replace(/\.$/, "");
        break;
      }
    } else if (t.startsWith("//") && t.length > 12 && !t.includes("----")) {
      signals.headerSummary = t.replace(/^\/\/\s*/, "").replace(/\.$/, "");
      break;
    } else if (!t.startsWith("/*")) {
      break;
    }
  }

  let inScripts = false;
  let inDeps = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    // package.json scripts & dependencies
    if (base === "package.json") {
      if (/"scripts"\s*:/.test(line)) {
        inScripts = true;
        inDeps = false;
        continue;
      }
      if (/"(devDependencies|dependencies|peerDependencies)"\s*:/.test(line)) {
        inDeps = true;
        inScripts = false;
        continue;
      }
      if (line.startsWith("}")) {
        inScripts = false;
        inDeps = false;
        continue;
      }
      const kv = line.match(/^"([^"]+)"\s*:\s*"([^"]+)"/);
      if (kv) {
        if (inScripts || (!inDeps && /node |npm |tsc |jest |vitest |prisma /.test(kv[2]))) {
          signals.scripts.push(kv[1]);
        } else if (inDeps || /^\^|~|\d+\./.test(kv[2])) {
          signals.deps.push(kv[1]);
        }
      }
      continue;
    }

    // .env / .env.example
    if (base.startsWith(".env")) {
      const envMatch = line.match(/^([A-Z][A-Z0-9_]{2,})\s*=/);
      if (envMatch) signals.envVars.push(envMatch[1]);
      continue;
    }

    // SQL migrations
    if (ext === ".sql") {
      const tbl = line.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([A-Za-z0-9_]+)"?/i);
      if (tbl) signals.sqlTables.push(tbl[1]);
      const alt = line.match(/^ALTER\s+TABLE\s+"?([A-Za-z0-9_]+)"?/i);
      if (alt) signals.sqlAlters.push(alt[1]);
      const idx = line.match(/^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([A-Za-z0-9_]+)"?/i);
      if (idx) signals.sqlIndexes.push(idx[1]);
      continue;
    }

    // Prisma schema
    if (ext === ".prisma") {
      const pm = line.match(/^model\s+([A-Za-z0-9_]+)/);
      if (pm) signals.prismaModels.push(pm[1]);
      const pe = line.match(/^enum\s+([A-Za-z0-9_]+)/);
      if (pe) signals.prismaEnums.push(pe[1]);
      continue;
    }

    // Code files (TS / JS / TSX / JSX)
    if (/\.(ts|tsx|js|jsx|mjs|cjs)$/i.test(ext)) {
      const cls = line.match(/^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z0-9_]+)/);
      if (cls) signals.classes.push(cls[1]);

      const fn = line.match(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(/);
      if (fn) signals.functions.push(fn[1]);

      const iface = line.match(/^(?:export\s+)?interface\s+([A-Za-z0-9_]+)/);
      if (iface) signals.interfaces.push(iface[1]);

      const typ = line.match(/^(?:export\s+)?type\s+([A-Za-z0-9_]+)\s*=/);
      if (typ) signals.types.push(typ[1]);

      const en = line.match(/^(?:export\s+)?enum\s+([A-Za-z0-9_]+)/);
      if (en) signals.enums.push(en[1]);

      const expConst = line.match(/^export\s+const\s+([A-Za-z0-9_]+)\s*=/);
      if (expConst) signals.exports.push(expConst[1]);

      const route = line.match(/\b(?:router|app)\.(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]/i);
      if (route) signals.routes.push(`${route[1].toUpperCase()} ${route[2]}`);

      if (/\b(?:it|test)\s*\(\s*["'`]/.test(line)) signals.testCount++;
      const desc = line.match(/\bdescribe\s*\(\s*["'`]([^"'`]+)["'`]/);
      if (desc) signals.describeBlocks.push(desc[1]);
    }
  }

  return signals;
}

function getFileRoleDescription(filePath) {
  const norm = filePath.replace(/\\/g, "/").toLowerCase();
  const base = path.basename(norm);

  if (base === "package.json") return "package configuration";
  if (base === "package-lock.json") return "dependency lockfile";
  if (base.startsWith(".env")) return "environment configuration";
  if (norm.includes("/migrations/") && base.endsWith(".sql")) return "database migration";
  if (base === "schema.prisma") return "Prisma database schema";
  if (base === "seed.ts" || base === "seed.js") return "database seed script";
  if (norm.includes("swagger")) return "API documentation (Swagger/OpenAPI)";
  if (base === "logger.ts" || base === "logger.js") return "logging configuration";
  if (base === "env.ts" || base === "env.js") return "environment variable validation";
  if (base === "app.ts" || base === "app.js") return "Express app bootstrap/middleware";
  if (norm.includes("/routes/index.") || base.endsWith(".routes.ts")) return "API route definitions";
  if (base.endsWith(".controller.ts")) return "HTTP controller";
  if (base.endsWith(".service.ts")) return "business logic service";
  if (base.endsWith(".repository.ts")) return "database repository layer";
  if (base.endsWith(".dto.ts")) return "data transfer objects (DTOs)";
  if (base.endsWith(".validation.ts")) return "request validation schemas";
  if (base.endsWith(".select.ts")) return "Prisma field projection/selectors";
  if (base.endsWith(".gateway.ts")) return "payment gateway integration";
  if (base.endsWith(".factory.ts")) return "provider factory";
  if (base.endsWith(".types.ts") || base.endsWith(".d.ts")) return "TypeScript type definitions";
  if (base.endsWith(".utils.ts") || base.endsWith(".util.ts")) return "utility helpers";
  if (norm.includes("/constants/")) return "shared constants/enums";
  if (norm.includes("/tests/") || base.includes(".test.") || base.includes(".spec.")) return "automated tests";
  if (norm.startsWith("scripts/")) return "automation script";
  if (norm.includes("/layouts/")) return "UI layout component";
  if (norm.includes("/pages/")) return "UI page component";
  if (norm.includes("/components/")) return "reusable UI component";
  return "source file";
}

function analyzeFileChange({ filePath, status, addedLines, removedLines, added, deleted, area, commitSubject }) {
  const base = path.basename(filePath).toLowerCase();
  const baseStatus = status.split(" ")[0];
  const isNew = baseStatus === "Added" || baseStatus === "Untracked";
  const verb = isNew ? "Created" : baseStatus === "Deleted" ? "Removed" : "Updated";
  const role = getFileRoleDescription(filePath);
  const subjectName = humanizeName(filePath);
  const sig = extractSignals(addedLines, filePath);
  const details = [];

  // Special-case well-known files for crisp, human descriptions
  if (base === "package-lock.json") {
    return {
      reason: `${verb} dependency lockfile (+${added} / -${deleted} lines) to match package.json updates.`,
      objective: "Kept installed package versions deterministic and reproducible across environments.",
    };
  }

  if (base === "package.json") {
    if (sig.scripts.length > 0) details.push(`script(s): ${formatList(uniq(sig.scripts, 4))}`);
    if (sig.deps.length > 0) details.push(`dependency/dependencies: ${formatList(uniq(sig.deps, 5))}`);
    const detailText = details.length > 0 ? ` — added ${details.join("; ")}` : "";
    return {
      reason: `${verb} ${role}${detailText}.`,
      objective:
        sig.scripts.length > 0
          ? `Enabled running ${formatList(uniq(sig.scripts, 3))} directly via npm.`
          : sig.deps.length > 0
            ? `Added required package(s) (${formatList(uniq(sig.deps, 4))}) for ${area} functionality.`
            : `Updated project configuration in ${area}.`,
    };
  }

  if (base.startsWith(".env")) {
    const vars = uniq(sig.envVars, 6);
    const varText = vars.length > 0 ? `: ${vars.join(", ")}` : "";
    return {
      reason: `${verb} ${role} with ${vars.length || "new"} environment variable(s)${varText}.`,
      objective: "Documented required configuration keys and secrets for local and deployment setup.",
    };
  }

  if (base.endsWith(".sql") && filePath.includes("/migrations/")) {
    const migrationLabel = path.basename(path.dirname(filePath)).replace(/^\d+_/, "").replace(/_/g, " ");
    if (sig.sqlTables.length > 0) details.push(`created table(s): ${formatList(uniq(sig.sqlTables, 4))}`);
    if (sig.sqlAlters.length > 0) details.push(`altered table(s): ${formatList(uniq(sig.sqlAlters, 4))}`);
    if (sig.sqlIndexes.length > 0) details.push(`added ${sig.sqlIndexes.length} index(es)`);
    return {
      reason: `${verb} ${role} (${migrationLabel})${details.length ? " — " + details.join("; ") : ""}.`,
      objective: `Applied database schema update to support ${migrationLabel}.`,
    };
  }

  if (base === "schema.prisma") {
    if (sig.prismaModels.length > 0) details.push(`model(s): ${formatList(uniq(sig.prismaModels, 5))}`);
    if (sig.prismaEnums.length > 0) details.push(`enum(s): ${formatList(uniq(sig.prismaEnums, 5))}`);
    return {
      reason: `${verb} ${role}${details.length ? " — added " + details.join("; ") : ""}.`,
      objective: "Updated data models and relations in Prisma ORM to align with new feature requirements.",
    };
  }

  if (role === "automated tests") {
    const suites = uniq(sig.describeBlocks, 3);
    const testInfo = sig.testCount > 0 ? `${sig.testCount} test case(s)` : "test assertions";
    const suiteInfo = suites.length > 0 ? ` for ${suites.join(", ")}` : ` for ${subjectName}`;
    return {
      reason: `${verb} ${role} adding ${testInfo}${suiteInfo} (+${added} / -${deleted} lines).`,
      objective: `Verified behavior and prevented regressions in ${subjectName || area}.`,
    };
  }

  if (role === "API route definitions") {
    const routes = uniq(sig.routes, 5);
    return {
      reason: `${verb} ${role}${routes.length ? ` — exposed ${routes.join(", ")}` : ` (+${added} / -${deleted} lines)`}.`,
      objective: `Wired HTTP endpoints into ${area} so clients can access the updated functionality.`,
    };
  }

  if (role === "API documentation (Swagger/OpenAPI)") {
    return {
      reason: `${verb} ${role} (+${added} / -${deleted} lines) with new/updated endpoint schemas and definitions.`,
      objective: "Kept interactive API docs accurate and up to date for frontend and QA integration.",
    };
  }

  // General source / script / component / service files
  const classes = uniq(sig.classes, 3);
  const fns = uniq(sig.functions, 4);
  const types = uniq([...sig.interfaces, ...sig.types, ...sig.enums], 4);
  const exportsList = uniq(sig.exports, 3);

  if (classes.length > 0) details.push(`class(es): ${classes.join(", ")}`);
  if (fns.length > 0) details.push(`function(s): ${fns.join(", ")}`);
  if (types.length > 0) details.push(`type(s): ${types.join(", ")}`);
  if (details.length === 0 && exportsList.length > 0) details.push(`export(s): ${exportsList.join(", ")}`);

  const reasonParts = [`${verb} ${role}`];
  if (sig.headerSummary && isNew) {
    reasonParts.push(`(${sig.headerSummary})`);
  }
  if (details.length > 0) {
    reasonParts.push(`— ${details.join("; ")}`);
  } else if (removedLines.length > 0 && addedLines.length > 0) {
    reasonParts.push(`— modified logic (+${added} / -${deleted} lines)`);
  } else {
    reasonParts.push(`(+${added} / -${deleted} lines)`);
  }

  let objective = "";
  switch (role) {
    case "payment gateway integration":
      objective = `Implemented ${subjectName} payment provider integration, request handling, and verification flow.`;
      break;
    case "provider factory":
      objective = "Centralized gateway instantiation so payment providers can be selected dynamically.";
      break;
    case "HTTP controller":
      objective = `Handled HTTP requests/responses and delegated ${subjectName} operations to the service layer.`;
      break;
    case "business logic service":
      objective = `Implemented/extended core ${subjectName} business rules, workflows, and state transitions.`;
      break;
    case "database repository layer":
      objective = `Added/updated database queries and persistence operations for ${subjectName}.`;
      break;
    case "data transfer objects (DTOs)":
      objective = `Standardized request/response data contracts for ${subjectName}.`;
      break;
    case "request validation schemas":
      objective = `Enforced input validation rules to reject malformed ${subjectName} payloads early.`;
      break;
    case "Prisma field projection/selectors":
      objective = `Defined reusable database select projections for safe and efficient ${subjectName} queries.`;
      break;
    case "TypeScript type definitions":
      objective = `Improved type safety with shared interfaces and types for ${subjectName}.`;
      break;
    case "utility helpers":
      objective = `Provided reusable helper functions for ${subjectName} processing.`;
      break;
    case "shared constants/enums":
      objective = `Centralized ${subjectName} constants and status values to avoid magic strings.`;
      break;
    case "environment variable validation":
      objective = "Validated new environment settings at startup to prevent runtime misconfiguration.";
      break;
    case "logging configuration":
      objective = "Improved observability and structured logging for debugging and monitoring.";
      break;
    case "Express app bootstrap/middleware":
      objective = "Registered updated middleware/routes in the main backend application pipeline.";
      break;
    case "database seed script":
      objective = "Updated initial seed data so development and test databases stay in sync.";
      break;
    case "automation script":
      objective = sig.headerSummary
        ? `${sig.headerSummary}.`
        : `Automated ${subjectName} workflow to save manual effort.`;
      break;
    default: {
      const ctx = commitSubject ? ` as part of "${commitSubject}"` : "";
      objective = `${isNew ? "Introduced" : "Improved"} ${subjectName || role} in ${area}${ctx}.`;
      break;
    }
  }

  return {
    reason: reasonParts.join(" ").replace(/\s+/g, " ").trim() + ".",
    objective,
  };
}

function summarizeModuleObjective(area, files) {
  const uniqueGoals = uniq(
    files.map((f) => f.objective),
    3
  );
  if (uniqueGoals.length === 0) return `Updated files in ${area}.`;
  return uniqueGoals.join(" ");
}

function buildCommitObjective(subject, files) {
  if (files.length === 0) return subject;

  const byRole = new Map();
  for (const f of files) {
    const role = getFileRoleDescription(f.filePath);
    byRole.set(role, (byRole.get(role) || 0) + 1);
  }

  const areas = uniq(
    files.map((f) => f.area),
    4
  );

  const highlights = [];
  if (byRole.has("database migration") || byRole.has("Prisma database schema")) {
    highlights.push("updated database schema & migrations");
  }
  if (byRole.has("payment gateway integration")) {
    const gateways = uniq(
      files
        .filter((f) => f.filePath.toLowerCase().endsWith(".gateway.ts"))
        .map((f) => humanizeName(f.filePath))
        .filter((n) => n && n.toLowerCase() !== "payment"),
      4
    );
    highlights.push(
      gateways.length > 0 ? `implemented payment gateway(s) (${gateways.join(", ")})` : "built payment gateway layer"
    );
  }
  if (byRole.has("business logic service") || byRole.has("HTTP controller") || byRole.has("API route definitions")) {
    highlights.push("delivered backend API endpoints & business logic");
  }
  if (byRole.has("automated tests")) {
    const testFiles = byRole.get("automated tests");
    highlights.push(`added/updated ${testFiles} test file(s)`);
  }
  if (byRole.has("API documentation (Swagger/OpenAPI)")) {
    highlights.push("updated Swagger API docs");
  }
  if (byRole.has("environment configuration") || byRole.has("environment variable validation")) {
    highlights.push("configured environment variables");
  }
  if (byRole.has("automation script")) {
    highlights.push("added automation script");
  }
  if (byRole.has("UI layout component") || byRole.has("UI page component") || byRole.has("reusable UI component")) {
    highlights.push("updated frontend UI components");
  }

  const goalText = highlights.length > 0 ? highlights.join(", ") : `updated ${files.length} file(s)`;
  return `Achieved "${subject}": ${goalText} across ${areas.join(", ")}.`;
}

function buildCommitDescription(subject, body, files) {
  const cleanBody = (body || "").trim().replace(/\s+/g, " ");
  if (cleanBody) return `${subject} — ${cleanBody}`;
  if (files.length === 0) return subject;

  const counts = { Added: 0, Modified: 0, Deleted: 0, Renamed: 0 };
  const areas = new Map();
  let addedLines = 0;
  let deletedLines = 0;

  for (const f of files) {
    const baseStatus = f.status.split(" ")[0];
    if (baseStatus in counts) counts[baseStatus]++;
    areas.set(f.area, (areas.get(f.area) || 0) + 1);
    addedLines += f.added;
    deletedLines += f.deleted;
  }

  const actionParts = [];
  if (counts.Added) actionParts.push(`added ${counts.Added}`);
  if (counts.Modified) actionParts.push(`modified ${counts.Modified}`);
  if (counts.Deleted) actionParts.push(`deleted ${counts.Deleted}`);
  if (counts.Renamed) actionParts.push(`renamed ${counts.Renamed}`);

  const topAreas = [...areas.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([area]) => area)
    .join(", ");
  const moreAreas = areas.size > 4 ? ` (+${areas.size - 4} more)` : "";
  const actionText = actionParts.length > 0 ? actionParts.join(", ") : `changed ${files.length}`;

  return `${subject} — ${actionText} file(s) across ${topAreas}${moreAreas} (+${addedLines} / -${deletedLines} lines).`;
}

// ---------------------------------------------------------------------------
// Data Collection (Commits + Uncommitted WIP)
// ---------------------------------------------------------------------------

function collectCommits(repoRoot, targetDate, authorFilter) {
  const sep = "\x1f";
  const recSep = "\x1e";
  const format = `%H${sep}%h${sep}%aI${sep}%an${sep}%ae${sep}%P${sep}%s${sep}%b${recSep}`;

  const gitArgs = [
    "log",
    `--since=${targetDate}T00:00:00`,
    `--until=${targetDate}T23:59:59`,
    `--pretty=format:${format}`,
  ];
  if (authorFilter) gitArgs.push(`--author=${authorFilter}`);

  const raw = git(gitArgs, repoRoot);
  if (!raw.trim()) return [];

  const commits = [];
  for (const record of raw.split(recSep)) {
    const trimmed = record.replace(/^\r?\n/, "");
    if (!trimmed) continue;
    const fields = trimmed.split(sep);
    if (fields.length < 8) continue;

    const [hash, shortHash, isoDate, author, email, parents, subject, body] = fields;
    const commitDate = new Date(isoDate.trim());
    if (formatLocalDate(commitDate) !== targetDate) continue;

    const isMerge = parents.trim().split(/\s+/).filter(Boolean).length > 1;
    const showFlags = isMerge ? ["-m", "--first-parent"] : [];

    const nameStatusOut = git(
      ["show", ...showFlags, "--name-status", "--pretty=format:", hash.trim()],
      repoRoot
    );
    const numstatOut = git(
      ["show", ...showFlags, "--numstat", "--pretty=format:", hash.trim()],
      repoRoot
    );
    const diffOut = git(
      ["show", ...showFlags, "-U1", "--pretty=format:", hash.trim()],
      repoRoot
    );

    const statusMap = parseNameStatus(nameStatusOut);
    const diffMap = splitDiffByFile(diffOut);
    const files = parseNumstat(numstatOut, statusMap).map((f) => {
      const diffEntry = diffMap.get(f.filePath) || { addedLines: [], removedLines: [] };
      const analysis = analyzeFileChange({
        ...f,
        addedLines: diffEntry.addedLines,
        removedLines: diffEntry.removedLines,
        commitSubject: subject.trim(),
      });
      return {
        ...f,
        reason: analysis.reason,
        objective: analysis.objective,
      };
    });

    const added = files.reduce((s, f) => s + f.added, 0);
    const deleted = files.reduce((s, f) => s + f.deleted, 0);
    const areas = [...new Set(files.map((f) => f.area))];
    const primaryArea =
      areas.length === 0
        ? "-"
        : areas.length <= 2
          ? areas.join(", ")
          : `${areas.slice(0, 2).join(", ")} +${areas.length - 2} more`;

    commits.push({
      hash: hash.trim(),
      shortHash: shortHash.trim(),
      date: commitDate,
      time: formatLocalTime(commitDate),
      author: author.trim(),
      email: email.trim(),
      isMerge,
      subject: subject.trim(),
      body: (body || "").trim(),
      description: buildCommitDescription(subject.trim(), body, files),
      objective: buildCommitObjective(subject.trim(), files),
      primaryArea,
      files,
      fileCount: files.length,
      added,
      deleted,
      net: added - deleted,
    });
  }

  commits.sort((a, b) => a.date.getTime() - b.date.getTime());
  return commits;
}

function collectUncommittedChanges(repoRoot) {
  const entries = [];

  // Staged changes
  const stagedStatus = parseNameStatus(git(["diff", "--cached", "--name-status"], repoRoot));
  const stagedDiffMap = splitDiffByFile(git(["diff", "--cached", "-U1"], repoRoot));
  const stagedFiles = parseNumstat(git(["diff", "--cached", "--numstat"], repoRoot), stagedStatus);
  for (const f of stagedFiles) {
    const diffEntry = stagedDiffMap.get(f.filePath) || { addedLines: [], removedLines: [] };
    const analysis = analyzeFileChange({
      ...f,
      addedLines: diffEntry.addedLines,
      removedLines: diffEntry.removedLines,
      commitSubject: "Staged changes",
    });
    entries.push({
      source: "Uncommitted (Staged)",
      shortHash: "STAGED",
      ...f,
      reason: analysis.reason,
      objective: analysis.objective,
    });
  }

  // Unstaged changes
  const unstagedStatus = parseNameStatus(git(["diff", "--name-status"], repoRoot));
  const unstagedDiffMap = splitDiffByFile(git(["diff", "-U1"], repoRoot));
  const unstagedFiles = parseNumstat(git(["diff", "--numstat"], repoRoot), unstagedStatus);
  for (const f of unstagedFiles) {
    const diffEntry = unstagedDiffMap.get(f.filePath) || { addedLines: [], removedLines: [] };
    const analysis = analyzeFileChange({
      ...f,
      addedLines: diffEntry.addedLines,
      removedLines: diffEntry.removedLines,
      commitSubject: "Working tree changes",
    });
    entries.push({
      source: "Uncommitted (Working Tree)",
      shortHash: "WIP",
      ...f,
      reason: analysis.reason,
      objective: analysis.objective,
    });
  }

  // Untracked files
  const untrackedOut = git(["ls-files", "--others", "--exclude-standard"], repoRoot);
  for (const rawLine of untrackedOut.split(/\r?\n/)) {
    const filePath = rawLine.trim();
    if (!filePath) continue;
    if (/^\d{4}-\d{2}-\d{2}\.xlsx$/i.test(path.basename(filePath))) continue;
    const text = readTextFileSafe(path.join(repoRoot, filePath));
    const lines = countLinesFromText(text);
    const addedLines = text ? text.split(/\r\n|\r|\n/) : [];
    const area = getModuleArea(filePath);
    const analysis = analyzeFileChange({
      filePath,
      status: "Untracked",
      addedLines,
      removedLines: [],
      added: lines,
      deleted: 0,
      area,
      commitSubject: "New file",
    });
    entries.push({
      source: "Untracked (New File)",
      shortHash: "NEW",
      filePath,
      area,
      status: "Untracked",
      added: lines,
      deleted: 0,
      net: lines,
      reason: analysis.reason,
      objective: analysis.objective,
    });
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Minimal Pure Node.js XLSX (OOXML) Writer — Zero External Dependencies
// ---------------------------------------------------------------------------

function escapeXml(value) {
  return String(value ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetter(colIndex) {
  let n = colIndex + 1;
  let s = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const STYLE = {
  DEFAULT: 0,
  TITLE: 1,
  SUBTITLE: 2,
  META_LABEL: 3,
  META_VALUE: 4,
  HEADER: 5,
  HEADER_CENTER: 6,
  TEXT: 7,
  TEXT_ALT: 8,
  CENTER: 9,
  CENTER_ALT: 10,
  INT: 11,
  INT_ALT: 12,
  ADD: 13,
  ADD_ALT: 14,
  DEL: 15,
  DEL_ALT: 16,
  NET: 17,
  NET_ALT: 18,
  TOTAL_LABEL: 19,
  TOTAL_INT: 20,
  TOTAL_ADD: 21,
  TOTAL_DEL: 22,
  TOTAL_NET: 23,
  SECTION: 24,
  KPI_LABEL: 25,
  KPI_VALUE: 26,
  CODE: 27,
  CODE_ALT: 28,
  CALLOUT: 29,
};

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="+#,##0;-#,##0;0"/>
    <numFmt numFmtId="166" formatCode="+#,##0;0;0"/>
  </numFmts>
  <fonts count="8">
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF475569"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF15803D"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="9">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/></patternFill></fill>
  </fills>
  <borders count="4">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="medium"><color rgb="FF1E3A5F"/></top>
      <bottom style="double"><color rgb="FF1E3A5F"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left/><right/>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="medium"><color rgb="FF2563EB"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="30">
    <!-- 0: DEFAULT -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <!-- 1: TITLE -->
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" indent="1"/>
    </xf>
    <!-- 2: SUBTITLE -->
    <xf numFmtId="0" fontId="2" fillId="4" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" indent="1"/>
    </xf>
    <!-- 3: META_LABEL -->
    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 4: META_VALUE -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 5: HEADER -->
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 6: HEADER_CENTER -->
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1"/>
    </xf>
    <!-- 7: TEXT -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="top" wrapText="1"/>
    </xf>
    <!-- 8: TEXT_ALT -->
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="top" wrapText="1"/>
    </xf>
    <!-- 9: CENTER -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="top" wrapText="1"/>
    </xf>
    <!-- 10: CENTER_ALT -->
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="top" wrapText="1"/>
    </xf>
    <!-- 11: INT -->
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 12: INT_ALT -->
    <xf numFmtId="164" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 13: ADD -->
    <xf numFmtId="166" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 14: ADD_ALT -->
    <xf numFmtId="166" fontId="5" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 15: DEL -->
    <xf numFmtId="164" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 16: DEL_ALT -->
    <xf numFmtId="164" fontId="6" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 17: NET -->
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 18: NET_ALT -->
    <xf numFmtId="165" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 19: TOTAL_LABEL -->
    <xf numFmtId="0" fontId="7" fillId="6" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center"/>
    </xf>
    <!-- 20: TOTAL_INT -->
    <xf numFmtId="164" fontId="7" fillId="6" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 21: TOTAL_ADD -->
    <xf numFmtId="166" fontId="5" fillId="6" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 22: TOTAL_DEL -->
    <xf numFmtId="164" fontId="6" fillId="6" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 23: TOTAL_NET -->
    <xf numFmtId="165" fontId="7" fillId="6" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 24: SECTION -->
    <xf numFmtId="0" fontId="7" fillId="7" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center"/>
    </xf>
    <!-- 25: KPI_LABEL -->
    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
    <!-- 26: KPI_VALUE -->
    <xf numFmtId="164" fontId="7" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center"/>
    </xf>
    <!-- 27: CODE -->
    <xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="top"/>
    </xf>
    <!-- 28: CODE_ALT -->
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="top"/>
    </xf>
    <!-- 29: CALLOUT -->
    <xf numFmtId="0" fontId="0" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="left" vertical="center" wrapText="1"/>
    </xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function makeCellXml(ref, cell) {
  if (cell === null || cell === undefined) return `<c r="${ref}"/>`;
  const style = cell.s ?? STYLE.DEFAULT;
  if (cell.f) {
    const cached = typeof cell.v === "number" ? `<v>${cell.v}</v>` : "";
    return `<c r="${ref}" s="${style}"><f>${escapeXml(cell.f)}</f>${cached}</c>`;
  }
  if (typeof cell.v === "number" && Number.isFinite(cell.v)) {
    return `<c r="${ref}" s="${style}"><v>${cell.v}</v></c>`;
  }
  const text = escapeXml(cell.v ?? "");
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
}

function buildWorksheetXml({ rows, colWidths, merges = [], freezeRow = 0, autoFilter = null }) {
  const colsXml = colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");

  const rowsXml = rows
    .map((row, rIdx) => {
      const rNum = rIdx + 1;
      const heightAttr = row.height ? ` ht="${row.height}" customHeight="1"` : "";
      const cellsXml = (row.cells || [])
        .map((cell, cIdx) => makeCellXml(`${colLetter(cIdx)}${rNum}`, cell))
        .join("");
      return `<row r="${rNum}"${heightAttr}>${cellsXml}</row>`;
    })
    .join("");

  const sheetViewsXml =
    freezeRow > 0
      ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;

  const autoFilterXml = autoFilter ? `<autoFilter ref="${autoFilter}"/>` : "";
  const mergeCellsXml =
    merges.length > 0
      ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${sheetViewsXml}
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
  ${autoFilterXml}
  ${mergeCellsXml}
  <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
</worksheet>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, "utf8");
    const dataBuf = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data, "utf8");
    const compressed = zlib.deflateRawSync(dataBuf);
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function writeXlsx(outputPath, sheets) {
  const sheetEntries = sheets.map((sheet, idx) => ({
    name: `xl/worksheets/sheet${idx + 1}.xml`,
    data: buildWorksheetXml(sheet),
  }));

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join("\n  ")}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map((s, i) => `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join("\n  ")}
  <Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const zipBuf = createZip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rootRels },
    { name: "xl/workbook.xml", data: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", data: workbookRels },
    { name: "xl/styles.xml", data: buildStylesXml() },
    ...sheetEntries,
  ]);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, zipBuf);
}

// ---------------------------------------------------------------------------
// Sheet Builders
// ---------------------------------------------------------------------------

function estimateRowHeight(texts, widths, minHeight = 20) {
  let maxLines = 1;
  for (let i = 0; i < texts.length; i++) {
    const str = String(texts[i] ?? "");
    const charsPerLine = Math.max(10, Math.floor((widths[i] || 15) * 1.08));
    const lines = str
      .split(/\r?\n/)
      .reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / charsPerLine)), 0);
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(minHeight, Math.min(180, maxLines * 14 + 8));
}

function buildDailyObjectiveText(commits, uncommitted) {
  const parts = [];
  for (const c of commits) {
    parts.push(`• ${c.objective}`);
  }
  if (uncommitted.length > 0) {
    const wipGoals = uniq(
      uncommitted.map((f) => f.objective),
      4
    );
    parts.push(`• In-Progress (WIP): ${wipGoals.join(" ")}`);
  }
  if (parts.length === 0) {
    return "No commits or working-tree changes were recorded for this date.";
  }
  return parts.join("\n");
}

function buildSummarySheet({
  projectName,
  targetDate,
  branch,
  authorLabel,
  generatedAt,
  commits,
  uncommitted,
  isToday,
}) {
  const uniqueCommitFiles = new Set();
  let commitAdded = 0;
  let commitDeleted = 0;
  const areaStats = new Map();

  for (const c of commits) {
    commitAdded += c.added;
    commitDeleted += c.deleted;
    for (const f of c.files) {
      uniqueCommitFiles.add(f.filePath);
      const entry = areaStats.get(f.area) || {
        area: f.area,
        files: new Set(),
        fileEntries: [],
        added: 0,
        deleted: 0,
      };
      entry.files.add(f.filePath);
      entry.fileEntries.push(f);
      entry.added += f.added;
      entry.deleted += f.deleted;
      areaStats.set(f.area, entry);
    }
  }

  let wipAdded = 0;
  let wipDeleted = 0;
  const uniqueWipFiles = new Set();
  for (const f of uncommitted) {
    uniqueWipFiles.add(f.filePath);
    wipAdded += f.added;
    wipDeleted += f.deleted;
    const entry = areaStats.get(f.area) || {
      area: f.area,
      files: new Set(),
      fileEntries: [],
      added: 0,
      deleted: 0,
    };
    entry.files.add(f.filePath);
    entry.fileEntries.push(f);
    entry.added += f.added;
    entry.deleted += f.deleted;
    areaStats.set(f.area, entry);
  }

  const colWidths = [28, 12, 14, 14, 14, 66];
  const totalCommits = commits.length;
  const totalFiles = new Set([...uniqueCommitFiles, ...uniqueWipFiles]).size;
  const totalAdded = commitAdded + wipAdded;
  const totalDeleted = commitDeleted + wipDeleted;
  const totalNet = totalAdded - totalDeleted;

  const dailyObjectiveText = buildDailyObjectiveText(commits, uncommitted);
  const dailyObjHeight = estimateRowHeight([dailyObjectiveText], [140], 28);
  const metaLine = `${projectName}  |  Branch: ${branch}  |  Author: ${authorLabel}`;

  const rows = [
    {
      height: 32,
      cells: [
        { v: `Daily Work Report — ${targetDate}`, s: STYLE.TITLE },
        { v: "", s: STYLE.TITLE },
        { v: "", s: STYLE.TITLE },
        { v: "", s: STYLE.TITLE },
        { v: "", s: STYLE.TITLE },
        { v: "", s: STYLE.TITLE },
      ],
    },
    {
      height: 20,
      cells: [
        { v: metaLine, s: STYLE.SUBTITLE },
        { v: "", s: STYLE.SUBTITLE },
        { v: "", s: STYLE.SUBTITLE },
        { v: "", s: STYLE.SUBTITLE },
        { v: "", s: STYLE.SUBTITLE },
        { v: "", s: STYLE.SUBTITLE },
      ],
    },
    { height: 10, cells: [] },
    {
      height: 22,
      cells: [
        { v: "Commits", s: STYLE.HEADER_CENTER },
        { v: "Files", s: STYLE.HEADER_CENTER },
        { v: "Lines Added (+)", s: STYLE.HEADER_CENTER },
        { v: "Lines Deleted (-)", s: STYLE.HEADER_CENTER },
        { v: "Net Lines", s: STYLE.HEADER_CENTER },
        { v: isToday && uniqueWipFiles.size > 0 ? "Note" : "", s: STYLE.HEADER },
      ],
    },
    {
      height: 24,
      cells: [
        { v: totalCommits, s: STYLE.KPI_VALUE },
        { v: totalFiles, s: STYLE.KPI_VALUE },
        { v: totalAdded, s: STYLE.ADD },
        { v: totalDeleted, s: STYLE.DEL },
        { v: totalNet, s: STYLE.TOTAL_NET },
        {
          v:
            isToday && uniqueWipFiles.size > 0
              ? `Includes ${uniqueWipFiles.size} uncommitted WIP file(s)`
              : "Committed work only",
          s: STYLE.TEXT,
        },
      ],
    },
    { height: 12, cells: [] },
    {
      height: 22,
      cells: [
        { v: "Daily Objective", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
      ],
    },
    {
      height: dailyObjHeight,
      cells: [
        { v: dailyObjectiveText, s: STYLE.CALLOUT },
        { v: "", s: STYLE.CALLOUT },
        { v: "", s: STYLE.CALLOUT },
        { v: "", s: STYLE.CALLOUT },
        { v: "", s: STYLE.CALLOUT },
        { v: "", s: STYLE.CALLOUT },
      ],
    },
    { height: 12, cells: [] },
    {
      height: 22,
      cells: [
        { v: "Work Breakdown by Module / Area", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
        { v: "", s: STYLE.SECTION },
      ],
    },
    {
      height: 24,
      cells: [
        { v: "Module / Area", s: STYLE.HEADER },
        { v: "Files", s: STYLE.HEADER_CENTER },
        { v: "Added (+)", s: STYLE.HEADER_CENTER },
        { v: "Deleted (-)", s: STYLE.HEADER_CENTER },
        { v: "Net Lines", s: STYLE.HEADER_CENTER },
        { v: "Objective Achieved", s: STYLE.HEADER },
      ],
    },
  ];

  const sortedAreas = [...areaStats.values()].sort(
    (a, b) => b.added + b.deleted - (a.added + a.deleted)
  );
  const dataStartRow = rows.length + 1;

  if (sortedAreas.length === 0) {
    rows.push({
      height: 24,
      cells: [
        { v: "No commits or working-tree changes found for this date.", s: STYLE.TEXT },
        { v: 0, s: STYLE.INT },
        { v: 0, s: STYLE.ADD },
        { v: 0, s: STYLE.DEL },
        { v: 0, s: STYLE.NET },
        { v: "-", s: STYLE.TEXT },
      ],
    });
  } else {
    sortedAreas.forEach((entry, idx) => {
      const alt = idx % 2 === 1;
      const summaryText = summarizeModuleObjective(entry.area, entry.fileEntries);
      rows.push({
        height: estimateRowHeight([entry.area, "", "", "", "", summaryText], colWidths, 24),
        cells: [
          { v: entry.area, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: entry.files.size, s: alt ? STYLE.INT_ALT : STYLE.INT },
          { v: entry.added, s: alt ? STYLE.ADD_ALT : STYLE.ADD },
          { v: entry.deleted, s: alt ? STYLE.DEL_ALT : STYLE.DEL },
          { v: entry.added - entry.deleted, s: alt ? STYLE.NET_ALT : STYLE.NET },
          { v: summaryText, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
        ],
      });
    });

    const dataEndRow = rows.length;
    rows.push({
      height: 24,
      cells: [
        { v: "TOTAL", s: STYLE.TOTAL_LABEL },
        {
          f: `SUM(B${dataStartRow}:B${dataEndRow})`,
          v: sortedAreas.reduce((s, e) => s + e.files.size, 0),
          s: STYLE.TOTAL_INT,
        },
        {
          f: `SUM(C${dataStartRow}:C${dataEndRow})`,
          v: sortedAreas.reduce((s, e) => s + e.added, 0),
          s: STYLE.TOTAL_ADD,
        },
        {
          f: `SUM(D${dataStartRow}:D${dataEndRow})`,
          v: sortedAreas.reduce((s, e) => s + e.deleted, 0),
          s: STYLE.TOTAL_DEL,
        },
        {
          f: `SUM(E${dataStartRow}:E${dataEndRow})`,
          v: sortedAreas.reduce((s, e) => s + (e.added - e.deleted), 0),
          s: STYLE.TOTAL_NET,
        },
        { v: "", s: STYLE.TOTAL_LABEL },
      ],
    });
  }

  return {
    name: "Summary",
    rows,
    colWidths,
    merges: [
      "A1:F1",
      "A2:F2",
      "A7:F7",
      "A8:F8",
      "A10:F10",
    ],
  };
}

function buildCommitsSheet(commits) {
  const colWidths = [5, 11, 10, 18, 26, 26, 46, 52, 9, 12, 12, 11, 44];
  const rows = [
    {
      height: 28,
      cells: [
        { v: "#", s: STYLE.HEADER_CENTER },
        { v: "Commit", s: STYLE.HEADER_CENTER },
        { v: "Time", s: STYLE.HEADER_CENTER },
        { v: "Author", s: STYLE.HEADER },
        { v: "Module / Area", s: STYLE.HEADER },
        { v: "Commit Message", s: STYLE.HEADER },
        { v: "Description (What Changed)", s: STYLE.HEADER },
        { v: "Objective Achieved", s: STYLE.HEADER },
        { v: "Files", s: STYLE.HEADER_CENTER },
        { v: "Added (+)", s: STYLE.HEADER_CENTER },
        { v: "Deleted (-)", s: STYLE.HEADER_CENTER },
        { v: "Net Lines", s: STYLE.HEADER_CENTER },
        { v: "Changed Files", s: STYLE.HEADER },
      ],
    },
  ];

  if (commits.length === 0) {
    rows.push({
      height: 24,
      cells: [
        { v: "-", s: STYLE.CENTER },
        { v: "-", s: STYLE.CENTER },
        { v: "-", s: STYLE.CENTER },
        { v: "-", s: STYLE.TEXT },
        { v: "-", s: STYLE.TEXT },
        { v: "No commits found on this date", s: STYLE.TEXT },
        { v: "Run with --date=YYYY-MM-DD or --all to include other dates/authors.", s: STYLE.TEXT },
        { v: "-", s: STYLE.TEXT },
        { v: 0, s: STYLE.INT },
        { v: 0, s: STYLE.ADD },
        { v: 0, s: STYLE.DEL },
        { v: 0, s: STYLE.NET },
        { v: "-", s: STYLE.TEXT },
      ],
    });
  } else {
    commits.forEach((c, idx) => {
      const alt = idx % 2 === 1;
      const filesList =
        c.files.length <= 15
          ? c.files.map((f) => f.filePath).join("\n")
          : `${c.files
              .slice(0, 15)
              .map((f) => f.filePath)
              .join("\n")}\n... and ${c.files.length - 15} more file(s) (see File Changes sheet)`;

      const texts = [
        idx + 1,
        c.shortHash,
        c.time,
        c.author,
        c.primaryArea,
        c.subject,
        c.description,
        c.objective,
        c.fileCount,
        c.added,
        c.deleted,
        c.net,
        filesList,
      ];

      rows.push({
        height: estimateRowHeight(texts, colWidths, 24),
        cells: [
          { v: idx + 1, s: alt ? STYLE.CENTER_ALT : STYLE.CENTER },
          { v: c.shortHash, s: alt ? STYLE.CODE_ALT : STYLE.CODE },
          { v: c.time, s: alt ? STYLE.CENTER_ALT : STYLE.CENTER },
          { v: c.author, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: c.primaryArea, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: c.subject, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: c.description, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: c.objective, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: c.fileCount, s: alt ? STYLE.INT_ALT : STYLE.INT },
          { v: c.added, s: alt ? STYLE.ADD_ALT : STYLE.ADD },
          { v: c.deleted, s: alt ? STYLE.DEL_ALT : STYLE.DEL },
          { v: c.net, s: alt ? STYLE.NET_ALT : STYLE.NET },
          { v: filesList, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
        ],
      });
    });

    const dataStart = 2;
    const dataEnd = rows.length;
    rows.push({
      height: 24,
      cells: [
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "TOTAL", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: `${commits.length} commit(s)`, s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        {
          f: `SUM(I${dataStart}:I${dataEnd})`,
          v: commits.reduce((s, c) => s + c.fileCount, 0),
          s: STYLE.TOTAL_INT,
        },
        {
          f: `SUM(J${dataStart}:J${dataEnd})`,
          v: commits.reduce((s, c) => s + c.added, 0),
          s: STYLE.TOTAL_ADD,
        },
        {
          f: `SUM(K${dataStart}:K${dataEnd})`,
          v: commits.reduce((s, c) => s + c.deleted, 0),
          s: STYLE.TOTAL_DEL,
        },
        {
          f: `SUM(L${dataStart}:L${dataEnd})`,
          v: commits.reduce((s, c) => s + c.net, 0),
          s: STYLE.TOTAL_NET,
        },
        { v: "", s: STYLE.TOTAL_LABEL },
      ],
    });
  }

  return {
    name: "Commits",
    rows,
    colWidths,
    freezeRow: 1,
    autoFilter: `A1:M${Math.max(2, commits.length + 1)}`,
  };
}

function buildFileChangesSheet(commits, uncommitted) {
  const colWidths = [5, 22, 11, 24, 50, 14, 12, 12, 11, 52, 50];
  const rows = [
    {
      height: 28,
      cells: [
        { v: "#", s: STYLE.HEADER_CENTER },
        { v: "Source", s: STYLE.HEADER },
        { v: "Commit", s: STYLE.HEADER_CENTER },
        { v: "Module / Area", s: STYLE.HEADER },
        { v: "File Path", s: STYLE.HEADER },
        { v: "Status", s: STYLE.HEADER_CENTER },
        { v: "Added (+)", s: STYLE.HEADER_CENTER },
        { v: "Deleted (-)", s: STYLE.HEADER_CENTER },
        { v: "Net Lines", s: STYLE.HEADER_CENTER },
        { v: "Why Edited (What Changed)", s: STYLE.HEADER },
        { v: "Objective Achieved", s: STYLE.HEADER },
      ],
    },
  ];

  const allEntries = [];
  for (const c of commits) {
    for (const f of c.files) {
      allEntries.push({
        source: c.isMerge ? "Merge Commit" : "Commit",
        shortHash: c.shortHash,
        area: f.area,
        filePath: f.filePath,
        status: f.status,
        added: f.added,
        deleted: f.deleted,
        net: f.net,
        reason: f.reason,
        objective: f.objective,
      });
    }
  }
  for (const f of uncommitted) {
    allEntries.push(f);
  }

  if (allEntries.length === 0) {
    rows.push({
      height: 24,
      cells: [
        { v: "-", s: STYLE.CENTER },
        { v: "-", s: STYLE.TEXT },
        { v: "-", s: STYLE.CENTER },
        { v: "-", s: STYLE.TEXT },
        { v: "No file changes found for this date", s: STYLE.TEXT },
        { v: "-", s: STYLE.CENTER },
        { v: 0, s: STYLE.ADD },
        { v: 0, s: STYLE.DEL },
        { v: 0, s: STYLE.NET },
        { v: "-", s: STYLE.TEXT },
        { v: "-", s: STYLE.TEXT },
      ],
    });
  } else {
    allEntries.forEach((e, idx) => {
      const alt = idx % 2 === 1;
      rows.push({
        height: estimateRowHeight(
          [idx + 1, e.source, e.shortHash, e.area, e.filePath, e.status, e.added, e.deleted, e.net, e.reason, e.objective],
          colWidths,
          24
        ),
        cells: [
          { v: idx + 1, s: alt ? STYLE.CENTER_ALT : STYLE.CENTER },
          { v: e.source, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: e.shortHash, s: alt ? STYLE.CODE_ALT : STYLE.CODE },
          { v: e.area, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: e.filePath, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: e.status, s: alt ? STYLE.CENTER_ALT : STYLE.CENTER },
          { v: e.added, s: alt ? STYLE.ADD_ALT : STYLE.ADD },
          { v: e.deleted, s: alt ? STYLE.DEL_ALT : STYLE.DEL },
          { v: e.net, s: alt ? STYLE.NET_ALT : STYLE.NET },
          { v: e.reason, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
          { v: e.objective, s: alt ? STYLE.TEXT_ALT : STYLE.TEXT },
        ],
      });
    });

    const dataStart = 2;
    const dataEnd = rows.length;
    rows.push({
      height: 24,
      cells: [
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "TOTAL", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: `${allEntries.length} file change row(s)`, s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
        {
          f: `SUM(G${dataStart}:G${dataEnd})`,
          v: allEntries.reduce((s, e) => s + e.added, 0),
          s: STYLE.TOTAL_ADD,
        },
        {
          f: `SUM(H${dataStart}:H${dataEnd})`,
          v: allEntries.reduce((s, e) => s + e.deleted, 0),
          s: STYLE.TOTAL_DEL,
        },
        {
          f: `SUM(I${dataStart}:I${dataEnd})`,
          v: allEntries.reduce((s, e) => s + e.net, 0),
          s: STYLE.TOTAL_NET,
        },
        { v: "", s: STYLE.TOTAL_LABEL },
        { v: "", s: STYLE.TOTAL_LABEL },
      ],
    });
  }

  return {
    name: "File Changes",
    rows,
    colWidths,
    freezeRow: 1,
    autoFilter: `A1:K${Math.max(2, allEntries.length + 1)}`,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const repoRoot = getRepoRoot();
  const projectName = path.basename(repoRoot);
  const today = formatLocalDate();
  const targetDate = args.date || today;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    console.error(`Invalid date "${targetDate}". Expected YYYY-MM-DD.`);
    process.exit(1);
  }

  const isToday = targetDate === today;
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"], repoRoot).trim() || "unknown";

  let authorFilter = null;
  let authorLabel = "All Authors";
  if (!args.allAuthors) {
    if (args.author) {
      authorFilter = args.author;
      authorLabel = args.author;
    } else {
      const gitUserEmail = git(["config", "user.email"], repoRoot).trim();
      const gitUserName = git(["config", "user.name"], repoRoot).trim();
      if (gitUserEmail) {
        authorFilter = gitUserEmail;
        authorLabel = gitUserName ? `${gitUserName} <${gitUserEmail}>` : gitUserEmail;
      } else if (gitUserName) {
        authorFilter = gitUserName;
        authorLabel = gitUserName;
      }
    }
  }

  const commits = collectCommits(repoRoot, targetDate, authorFilter);
  const uncommitted = isToday ? collectUncommittedChanges(repoRoot) : [];

  const outputPath = args.out
    ? path.resolve(repoRoot, args.out)
    : path.join(repoRoot, `${targetDate}.xlsx`);

  const generatedAt = formatLocalDateTime();
  const sheets = [
    buildSummarySheet({
      projectName,
      targetDate,
      branch,
      authorLabel,
      generatedAt,
      commits,
      uncommitted,
      isToday,
    }),
    buildCommitsSheet(commits),
    buildFileChangesSheet(commits, uncommitted),
  ];

  writeXlsx(outputPath, sheets);

  const commitAdded = commits.reduce((s, c) => s + c.added, 0);
  const commitDeleted = commits.reduce((s, c) => s + c.deleted, 0);
  const wipAdded = uncommitted.reduce((s, f) => s + f.added, 0);
  const wipDeleted = uncommitted.reduce((s, f) => s + f.deleted, 0);

  console.log(`\nDaily report created: ${outputPath}`);
  console.log(`  Date:        ${targetDate} (${isToday ? "today - includes WIP" : "historical"})`);
  console.log(`  Branch:      ${branch}`);
  console.log(`  Author:      ${authorLabel}`);
  console.log(`  Commits:     ${commits.length} (+${commitAdded} / -${commitDeleted} lines)`);
  if (isToday) {
    console.log(`  WIP changes: ${uncommitted.length} file entry/entries (+${wipAdded} / -${wipDeleted} lines)`);
  }
  console.log(`  Total lines: +${commitAdded + wipAdded} / -${commitDeleted + wipDeleted} (net ${commitAdded + wipAdded - commitDeleted - wipDeleted})\n`);
}

main();
