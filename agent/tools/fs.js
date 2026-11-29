/**
 * Workspace File System Tools for OmniAgent
 * Provides safe, structured file operations with path validation and line numbering.
 */
const fs = require('fs');
const path = require('path');

const IGNORED_DIRS = new Set(['.git', 'node_modules', '.vscode', '.idea', 'dist', 'build', '.next']);

function resolveSafePath(workspaceRoot, targetPath) {
  const root = path.resolve(workspaceRoot);
  const resolved = path.resolve(root, targetPath);
  // Allow paths inside the workspace root
  if (!resolved.startsWith(root)) {
    throw new Error(`Access denied: path '${targetPath}' is outside workspace root.`);
  }
  return resolved;
}

function listDir(workspaceRoot, relDir = '', recursive = false, maxDepth = 3, currentDepth = 0) {
  const full = resolveSafePath(workspaceRoot, relDir);
  if (!fs.existsSync(full)) return { error: `Directory not found: ${relDir}` };
  const stat = fs.statSync(full);
  if (!stat.isDirectory()) return { error: `Path is not a directory: ${relDir}` };

  const entries = fs.readdirSync(full, { withFileTypes: true });
  const result = [];

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const itemRel = path.join(relDir, entry.name).replace(/\\/g, '/');
    const isDir = entry.isDirectory();

    const node = {
      name: entry.name,
      path: itemRel,
      type: isDir ? 'directory' : 'file',
      size: isDir ? undefined : fs.statSync(path.join(full, entry.name)).size
    };

    if (isDir && recursive && currentDepth < maxDepth) {
      node.children = listDir(workspaceRoot, itemRel, true, maxDepth, currentDepth + 1).entries || [];
    }

    result.push(node);
  }

  // Sort: directories first, then alphabetically
  result.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return { dir: relDir, entries: result };
}

function readFile(workspaceRoot, filePath, startLine = 1, endLine = null) {
  const full = resolveSafePath(workspaceRoot, filePath);
  if (!fs.existsSync(full)) return { error: `File not found: ${filePath}` };
  const stat = fs.statSync(full);
  if (stat.isDirectory()) return { error: `Cannot read a directory: ${filePath}` };

  // Check file size (guard against reading huge binary files)
  if (stat.size > 2 * 1024 * 1024) {
    return { error: `File is too large (${(stat.size / 1024 / 1024).toFixed(1)}MB). Max supported size is 2MB.` };
  }

  const raw = fs.readFileSync(full, 'utf8');
  const allLines = raw.split(/\r?\n/);
  const total = allLines.length;

  const start = Math.max(1, parseInt(startLine, 10) || 1);
  const end = endLine ? Math.min(total, parseInt(endLine, 10) || total) : total;

  const slice = allLines.slice(start - 1, end);
  const numbered = slice.map((line, idx) => `${start + idx} | ${line}`).join('\n');

  return {
    path: filePath,
    totalLines: total,
    startLine: start,
    endLine: end,
    content: numbered,
    rawContent: raw
  };
}

function writeFile(workspaceRoot, filePath, content, overwrite = true) {
  const full = resolveSafePath(workspaceRoot, filePath);
  const exists = fs.existsSync(full);

  if (exists && !overwrite) {
    return { error: `File already exists: ${filePath}. Set overwrite=true to replace.` };
  }

  const parent = path.dirname(full);
  if (!fs.existsSync(parent)) {
    fs.mkdirSync(parent, { recursive: true });
  }

  fs.writeFileSync(full, content, 'utf8');
  const stat = fs.statSync(full);

  return {
    success: true,
    path: filePath,
    created: !exists,
    bytesWritten: stat.size,
    message: exists ? `Updated file ${filePath}` : `Created file ${filePath}`
  };
}

function editFile(workspaceRoot, filePath, target, replacement) {
  const full = resolveSafePath(workspaceRoot, filePath);
  if (!fs.existsSync(full)) return { error: `File not found: ${filePath}` };

  const content = fs.readFileSync(full, 'utf8');
  if (!content.includes(target)) {
    return {
      error: `Target string not found in ${filePath}. Ensure exact whitespace and content match.`,
      targetPreview: target.slice(0, 100)
    };
  }

  // Count occurrences
  const parts = content.split(target);
  const count = parts.length - 1;

  const newContent = content.replaceAll(target, replacement);
  fs.writeFileSync(full, newContent, 'utf8');

  return {
    success: true,
    path: filePath,
    occurrencesReplaced: count,
    message: `Replaced ${count} occurrence(s) in ${filePath}`
  };
}

function searchFiles(workspaceRoot, query, subDir = '', maxResults = 50) {
  const root = resolveSafePath(workspaceRoot, subDir);
  const results = [];
  const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  function walk(current) {
    if (results.length >= maxResults) return;
    const entries = fs.readdirSync(current, { withFileTypes: true });

    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const full = path.join(current, entry.name);

      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        // Skip binary or huge files
        const ext = path.extname(entry.name).toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.gif', '.ico', '.pdf', '.zip', '.exe', '.dll', '.woff', '.woff2'].includes(ext)) continue;

        try {
          const stat = fs.statSync(full);
          if (stat.size > 500 * 1024) continue; // skip > 500KB

          const content = fs.readFileSync(full, 'utf8');
          const lines = content.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (regex.test(lines[i])) {
              const rel = path.relative(workspaceRoot, full).replace(/\\/g, '/');
              results.push({
                file: rel,
                line: i + 1,
                text: lines[i].trim().slice(0, 200)
              });
              if (results.length >= maxResults) return;
            }
          }
        } catch {}
      }
    }
  }

  walk(root);
  return { query, count: results.length, matches: results };
}

function deleteFile(workspaceRoot, filePath) {
  const full = resolveSafePath(workspaceRoot, filePath);
  if (!fs.existsSync(full)) return { error: `Path not found: ${filePath}` };

  const stat = fs.statSync(full);
  if (stat.isDirectory()) {
    fs.rmSync(full, { recursive: true, force: true });
    return { success: true, message: `Deleted directory ${filePath}` };
  } else {
    fs.unlinkSync(full);
    return { success: true, message: `Deleted file ${filePath}` };
  }
}

function createDirectory(workspaceRoot, dirPath) {
  const full = resolveSafePath(workspaceRoot, dirPath);
  if (fs.existsSync(full)) {
    return { success: true, message: `Directory already exists: ${dirPath}`, path: dirPath };
  }
  fs.mkdirSync(full, { recursive: true });
  return { success: true, message: `Created directory: ${dirPath}`, path: dirPath };
}

function copyFile(workspaceRoot, sourcePath, destPath) {
  const src = resolveSafePath(workspaceRoot, sourcePath);
  const dst = resolveSafePath(workspaceRoot, destPath);
  if (!fs.existsSync(src)) return { error: `Source not found: ${sourcePath}` };
  const parent = path.dirname(dst);
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
  return { success: true, message: `Copied ${sourcePath} to ${destPath}`, from: sourcePath, to: destPath };
}

function moveFile(workspaceRoot, sourcePath, destPath) {
  const src = resolveSafePath(workspaceRoot, sourcePath);
  const dst = resolveSafePath(workspaceRoot, destPath);
  if (!fs.existsSync(src)) return { error: `Source not found: ${sourcePath}` };
  const parent = path.dirname(dst);
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  fs.renameSync(src, dst);
  return { success: true, message: `Moved ${sourcePath} to ${destPath}`, from: sourcePath, to: destPath };
}

module.exports = {
  resolveSafePath,
  listDir,
  readFile,
  writeFile,
  editFile,
  searchFiles,
  deleteFile,
  createDirectory,
  copyFile,
  moveFile
};
