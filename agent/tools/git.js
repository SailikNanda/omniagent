/**
 * Git Operations for OmniAgent
 * Provides structured git status, diff, commit, and branch information.
 */
const { runCommand } = require('./terminal');

async function gitStatus(cwd) {
  const branchRes = await runCommand({ command: 'git branch --show-current', cwd, timeoutMs: 5000 });
  const statusRes = await runCommand({ command: 'git status --porcelain', cwd, timeoutMs: 5000 });

  if (statusRes.exitCode !== 0) {
    return { error: 'Not a git repository or git error', raw: statusRes.stderr };
  }

  const lines = statusRes.stdout ? statusRes.stdout.split('\n').filter(Boolean) : [];
  const files = lines.map((line) => {
    const code = line.slice(0, 2);
    const file = line.slice(3).trim();
    let status = 'modified';
    if (code.includes('?')) status = 'untracked';
    else if (code.includes('A')) status = 'added';
    else if (code.includes('D')) status = 'deleted';
    else if (code.includes('R')) status = 'renamed';
    return { code: code.trim(), file, status };
  });

  return {
    branch: branchRes.stdout.trim() || 'unknown',
    clean: files.length === 0,
    fileCount: files.length,
    files
  };
}

async function gitDiff(cwd, file = '') {
  const target = file ? `"${file}"` : '';
  const diffRes = await runCommand({ command: `git diff ${target}`, cwd, timeoutMs: 8000 });
  const cachedDiffRes = await runCommand({ command: `git diff --cached ${target}`, cwd, timeoutMs: 8000 });

  return {
    diff: diffRes.stdout || '',
    stagedDiff: cachedDiffRes.stdout || '',
    hasChanges: !!(diffRes.stdout || cachedDiffRes.stdout)
  };
}

async function gitCommit(cwd, message) {
  if (!message || !message.trim()) return { error: 'Commit message is required' };
  const addRes = await runCommand({ command: 'git add -A', cwd, timeoutMs: 10000 });
  if (addRes.exitCode !== 0) return { error: 'git add failed', stderr: addRes.stderr };

  const commitRes = await runCommand({ command: `git commit -m "${message.replace(/"/g, '\\"')}"`, cwd, timeoutMs: 10000 });
  return {
    success: commitRes.exitCode === 0,
    output: commitRes.stdout || commitRes.stderr
  };
}

async function gitLog(cwd, limit = 5) {
  const res = await runCommand({ command: `git log -n ${limit} --pretty=format:"%h|%an|%ar|%s"`, cwd, timeoutMs: 5000 });
  if (res.exitCode !== 0) return { commits: [] };

  const commits = res.stdout.split('\n').filter(Boolean).map((line) => {
    const [hash, author, date, message] = line.split('|');
    return { hash, author, date, message };
  });

  return { commits };
}

module.exports = {
  gitStatus,
  gitDiff,
  gitCommit,
  gitLog
};
