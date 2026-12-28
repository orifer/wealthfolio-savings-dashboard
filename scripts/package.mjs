import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, "manifest.json"), "utf8"));
const distDir = path.join(rootDir, "dist");
const assetsDir = path.join(rootDir, "assets");

if (!fs.existsSync(path.join(distDir, "addon.js"))) {
  console.error("Error: dist/addon.js not found. Run `npm run build` first.");
  process.exit(1);
}

fs.mkdirSync(assetsDir, { recursive: true });

// Remove sourcemaps from dist before packaging
for (const entry of fs.readdirSync(distDir)) {
  if (entry.endsWith(".map")) {
    fs.rmSync(path.join(distDir, entry), { force: true });
  }
}

const zipName = `${manifest.id}-${manifest.version}.zip`;
const zipPath = path.join(distDir, zipName);
fs.rmSync(zipPath, { force: true });

// Stage files into a temporary directory so the zip has a clean root layout
const stagingDir = path.join(distDir, ".package-staging");
fs.rmSync(stagingDir, { recursive: true, force: true });
fs.mkdirSync(path.join(stagingDir, "dist"), { recursive: true });
fs.mkdirSync(path.join(stagingDir, "assets"), { recursive: true });

fs.copyFileSync(path.join(rootDir, "manifest.json"), path.join(stagingDir, "manifest.json"));
fs.copyFileSync(path.join(rootDir, "README.md"), path.join(stagingDir, "README.md"));

for (const entry of fs.readdirSync(distDir)) {
  if (entry === ".package-staging" || entry.endsWith(".zip") || entry.endsWith(".map")) {
    continue;
  }
  fs.cpSync(path.join(distDir, entry), path.join(stagingDir, "dist", entry), { recursive: true });
}

for (const entry of fs.readdirSync(assetsDir)) {
  fs.cpSync(path.join(assetsDir, entry), path.join(stagingDir, "assets", entry), { recursive: true });
}

try {
  if (process.platform === "win32") {
    // Use forward-slash entry names so Linux/Docker unzip extractors (e.g. Unraid)
    // unpack dist/addon.js into dist/ rather than treating backslashes as literal filenames.
    const psScript = `
      $src = '${stagingDir.replace(/'/g, "''")}'
      $dst = '${zipPath.replace(/'/g, "''")}'
      Add-Type -AssemblyName System.IO.Compression
      Add-Type -AssemblyName System.IO.Compression.FileSystem
      $archive = [System.IO.Compression.ZipFile]::Open($dst, [System.IO.Compression.ZipArchiveMode]::Create)
      try {
        Get-ChildItem -Path $src -Recurse -File | ForEach-Object {
          $rel = $_.FullName.Substring($src.Length + 1).Replace('\\', '/')
          [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $archive,
            $_.FullName,
            $rel,
            [System.IO.Compression.CompressionLevel]::Optimal
          ) | Out-Null
        }
      } finally {
        $archive.Dispose()
      }
    `;
    execFileSync("powershell", ["-NoProfile", "-Command", psScript], { stdio: "inherit" });
  } else {
    execFileSync("zip", ["-r", zipPath, "."], { cwd: stagingDir, stdio: "inherit" });
  }
} finally {
  fs.rmSync(stagingDir, { recursive: true, force: true });
}

const stats = fs.statSync(zipPath);
console.log(`Packaged ${zipName} (${(stats.size / 1024).toFixed(1)} KB) -> ${zipPath}`);
