/**
 * Terminal & Process Execution Engine for OmniAgent
 * Supports synchronous foreground execution, background long-running daemons,
 * process monitoring, and kill controls.
 */
const { spawn } = require('child_process');
const path = require('path');

const tasks = new Map();
let taskCounter = 1;

function getShell() {
  if (process.platform === 'win32') {
    return { cmd: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command'] };
  }
  return { cmd: '/bin/bash', args: ['-c'] };
}

function runCommand({ command, cwd, timeoutMs = 30000, isBackground = false }) {
  return new Promise((resolve) => {
    const taskId = `task-${taskCounter++}`;
    const shell = getShell();
    const effectiveCwd = cwd ? path.resolve(cwd) : process.cwd();

    let stdoutBuf = '';
    let stderrBuf = '';
    let isDone = false;
    const startTime = Date.now();

    const child = spawn(shell.cmd, [...shell.args, command], {
      cwd: effectiveCwd,
      windowsHide: true,
      env: { ...process.env, CI: 'true', FORCE_COLOR: '0' }
    });

    const taskRecord = {
      id: taskId,
      command,
      cwd: effectiveCwd,
      pid: child.pid,
      startTime,
      status: 'running',
      stdout: '',
      stderr: '',
      exitCode: null,
      process: child
    };

    tasks.set(taskId, taskRecord);

    child.stdout.on('data', (d) => {
      const s = d.toString('utf8');
      stdoutBuf += s;
      taskRecord.stdout = (taskRecord.stdout + s).slice(-50000); // keep last 50k chars
    });

    child.stderr.on('data', (d) => {
      const s = d.toString('utf8');
      stderrBuf += s;
      taskRecord.stderr = (taskRecord.stderr + s).slice(-50000);
    });

    child.on('error', (err) => {
      if (isDone) return;
      isDone = true;
      taskRecord.status = 'error';
      taskRecord.error = err.message;
      resolve({
        taskId,
        command,
        status: 'error',
        exitCode: -1,
        stdout: stdoutBuf,
        stderr: err.message,
        durationMs: Date.now() - startTime
      });
    });

    child.on('close', (code) => {
      if (isDone) return;
      isDone = true;
      taskRecord.status = 'done';
      taskRecord.exitCode = code;
      taskRecord.durationMs = Date.now() - startTime;

      resolve({
        taskId,
        command,
        status: 'done',
        exitCode: code,
        stdout: stdoutBuf.trim(),
        stderr: stderrBuf.trim(),
        durationMs: Date.now() - startTime
      });
    });

    // If marked as background, resolve immediately with running status
    if (isBackground) {
      setTimeout(() => {
        if (!isDone) {
          resolve({
            taskId,
            command,
            status: 'running',
            pid: child.pid,
            message: `Background task started with ID ${taskId}`
          });
        }
      }, 500);
    }

    // Handle timeout for foreground tasks
    if (!isBackground && timeoutMs > 0) {
      setTimeout(() => {
        if (!isDone) {
          isDone = true;
          killProcess(child.pid);
          taskRecord.status = 'timeout';
          resolve({
            taskId,
            command,
            status: 'timeout',
            exitCode: -1,
            stdout: stdoutBuf.trim(),
            stderr: `Command timed out after ${timeoutMs / 1000}s`,
            durationMs: timeoutMs
          });
        }
      }, timeoutMs);
    }
  });
}

function killProcess(pid) {
  if (!pid) return;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/F', '/T', '/PID', String(pid)], { windowsHide: true });
    } else {
      process.kill(-pid, 'SIGKILL');
    }
  } catch {}
}

function killTask(taskId) {
  const t = tasks.get(taskId);
  if (!t) return { error: `Task not found: ${taskId}` };
  if (t.status === 'running' && t.pid) {
    killProcess(t.pid);
    t.status = 'killed';
    return { success: true, taskId, message: `Killed task ${taskId}` };
  }
  return { message: `Task ${taskId} is already ${t.status}` };
}

function listTasks() {
  return Array.from(tasks.values()).map((t) => ({
    id: t.id,
    command: t.command,
    status: t.status,
    pid: t.pid,
    durationMs: t.durationMs || (Date.now() - t.startTime),
    stdoutPreview: t.stdout.slice(-500),
    stderrPreview: t.stderr.slice(-500)
  }));
}

function getTask(taskId) {
  const t = tasks.get(taskId);
  if (!t) return null;
  return {
    id: t.id,
    command: t.command,
    status: t.status,
    pid: t.pid,
    stdout: t.stdout,
    stderr: t.stderr,
    exitCode: t.exitCode
  };
}

module.exports = {
  runCommand,
  killTask,
  listTasks,
  getTask
};
