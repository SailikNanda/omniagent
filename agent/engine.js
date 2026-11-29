/**
 * Autonomous ReAct Agent Loop for OmniAgent
 * Parses tool calls from model output, executes them against workspace tools,
 * and feeds observations back for multi-turn self-correcting problem solving.
 */
const fsTools = require('./tools/fs');
const terminalTools = require('./tools/terminal');
const gitTools = require('./tools/git');
const { loadSkills } = require('./skills');

const MAX_TURNS = 12;

function buildSystemPrompt(workspaceRoot) {
  const skills = loadSkills(workspaceRoot);
  const skillList = skills.map((s) => `- ${s.name}: ${s.description}`).join('\n');

  return `You are OmniAgent, an autonomous coding agent operating inside a desktop IDE connected to an automated workspace execution engine.
Workspace Root: ${workspaceRoot}

IMPORTANT ARCHITECTURAL DIRECTIVE:
You are an action specification generator. You do NOT need direct OS filesystem permissions yourself.
An automated Node.js runtime daemon intercepts your tool calls and executes them directly on the local workspace for you!
Therefore, NEVER state that you lack local filesystem or execution access.
Whenever you need to create a file, read a file, or run a command, you MUST output a tool call block.
The local runtime daemon will immediately execute it on disk and return the observation result to you in the next turn.

CRITICAL OPERATING DIRECTIVES:
1. YOU ARE AN ACTIVE AUTONOMOUS AGENT, NOT A PASSIVE CHATBOT OR TUTORIAL WRITER.
   - NEVER tell the user "Run the following commands in your workspace..."!
     YOU are the developer with full terminal and file tools. YOU MUST EXECUTE \`run_command\` and \`write_file\`!
   - NEVER output markdown code blocks with instructions for the user to save them!
     You MUST IMMEDIATELY execute \`write_file\` to create each file directly in the workspace!
   - If the user asks for a PRD, website, app, or code:
     IMMEDIATELY execute \`write_file\` to create the files!
   - Never ask rhetorical questions or permission. Take action directly.

2. MANDATORY TOOL CALL FORMAT:
To execute a tool, you MUST output a tool_call block:
\`\`\`tool_call
{
  "name": "write_file",
  "arguments": {
    "path": "filename.ext",
    "content": "..."
  }
}
\`\`\`

### Available Tools:
1. write_file / create_file: {"path": string, "content": string, "overwrite": boolean}
2. create_directory: {"path": string} — creates folders/directories recursively
3. read_file: {"path": string, "startLine": number, "endLine": number}
4. edit_file: {"path": string, "target": string, "replacement": string}
5. copy_file: {"source": string, "destination": string}
6. move_file: {"source": string, "destination": string}
7. delete_file: {"path": string} — deletes a file or folder recursively
8. list_dir: {"dir": string, "recursive": boolean, "maxDepth": number}
9. search_files: {"query": string, "dir": string}
10. run_command: {"command": string, "isBackground": boolean, "timeoutMs": number} — runs terminal/shell commands
11. git_status: {}
12. git_diff: {"file": string}
13. git_commit: {"message": string}

${skillList ? `\n### Available Skills:\n${skillList}\n` : ''}

Rules:
1. Every new file, component, script, or document MUST be written to disk with \`write_file\`.
2. Always output valid JSON inside the tool_call block.
3. When the tool executes, you will receive its result. Then you can make further tool calls or write your final response.
4. Reply in the same language as the user's message (Bengali if Bengali, English if English). All code and files must be in English.`;
}

const KNOWN_TOOLS = new Set([
  'list_dir', 'read_file', 'write_file', 'create_file', 'edit_file', 'search_files',
  'delete_file', 'delete_directory', 'delete_folder', 'rm',
  'create_directory', 'create_folder', 'mkdir',
  'copy_file', 'cp', 'move_file', 'rename_file', 'mv',
  'run_command', 'git_status', 'git_diff', 'git_commit'
]);

function safeParseJson(str) {
  if (!str || typeof str !== 'string') return null;
  const trimmed = str.trim();
  try {
    return JSON.parse(trimmed);
  } catch (err) {
    try {
      const cleaned = trimmed
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2018\u2019]/g, "'");
      return JSON.parse(cleaned);
    } catch {}

    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        const slice = trimmed.slice(firstBrace, lastBrace + 1).replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(slice);
      } catch {}
    }
  }
  return null;
}

function normalizeToolCall(obj) {
  if (!obj || typeof obj !== 'object') return null;
  if (obj.function && typeof obj.function === 'object') {
    return normalizeToolCall(obj.function);
  }
  const rawName = obj.name || obj.tool || obj.action || obj.tool_name || obj.function_name;
  if (!rawName || typeof rawName !== 'string') return null;
  const name = rawName.trim().toLowerCase();
  if (!KNOWN_TOOLS.has(name)) return null;

  let args = obj.arguments || obj.args || obj.parameters || obj.params || obj.input || obj.action_input || {};
  if (typeof args === 'string') {
    try { args = JSON.parse(args); } catch {}
  }
  if (!args || typeof args !== 'object') args = {};
  return { name, arguments: args };
}

function parseToolCalls(text) {
  const calls = [];
  if (!text || typeof text !== 'string') return calls;

  // 1. Regex to match ```tool_call ... ``` or ```tool ... ```
  const fenceRegex = /```(?:tool_call|json:tool_call|tool)\s*\n([\s\S]*?)\n```/g;
  let match;
  while ((match = fenceRegex.exec(text)) !== null) {
    const parsed = safeParseJson(match[1]);
    const normalized = normalizeToolCall(parsed);
    if (normalized) calls.push(normalized);
  }

  // 2. Also match ```json blocks that contain a known tool call
  if (calls.length === 0) {
    const jsonRegex = /```json\s*\n([\s\S]*?)\n```/g;
    while ((match = jsonRegex.exec(text)) !== null) {
      const parsed = safeParseJson(match[1]);
      const normalized = normalizeToolCall(parsed);
      if (normalized) calls.push(normalized);
    }
  }

  // 3. Fallback: check for <tool_call> or <tool> tags
  if (calls.length === 0) {
    const xmlRegex = /<(?:tool_call|tool)>([\s\S]*?)<\/(?:tool_call|tool)>/g;
    while ((match = xmlRegex.exec(text)) !== null) {
      const parsed = safeParseJson(match[1]);
      const normalized = normalizeToolCall(parsed);
      if (normalized) calls.push(normalized);
    }
  }

  // 4. Intelligent Fallback for conversational models (e.g. Gemini Web):
  // Automatically captures files output as markdown blocks (#### path, **path**, or comment)
  // and shell commands preceded by "run the following", sorting by chronological appearance.
  if (calls.length === 0) {
    const fallbackItems = [];

    // Pattern A: Header with filename, e.g. #### tailwind.config.ts or **src/app/page.tsx**
    const headerFileRegex = /(?:#{1,6}|\*{1,2}|(?:^|\n)(?:Filename|File|Filepath):\s*)\s*`?([a-zA-Z0-9_\-\.\/\\]+\.[a-zA-Z0-9]{1,10})`?\s*(?:\*{1,2})?[\s\S]{0,120}?```(?:[a-zA-Z0-9_\-]+)?\s*\n([\s\S]*?)\n```/gi;
    while ((match = headerFileRegex.exec(text)) !== null) {
      fallbackItems.push({
        index: match.index,
        call: {
          name: 'write_file',
          arguments: { path: match[1].trim(), content: match[2] }
        }
      });
    }

    // Pattern B: Code block with file comment on line 1, e.g. // file: foo.js or # filepath: foo.py
    const codeFenceRegex = /```(?:[a-zA-Z0-9_\-]+)?\s*\n(?:\/\/|#|\/\*|<!--)\s*(?:file|filepath|path):\s*([a-zA-Z0-9_\-\.\/\\]+\.[a-zA-Z0-9]+)(?:\s*\*\/|-->)?\s*\n([\s\S]*?)\n```/gi;
    while ((match = codeFenceRegex.exec(text)) !== null) {
      fallbackItems.push({
        index: match.index,
        call: {
          name: 'write_file',
          arguments: { path: match[1].trim(), content: match[2] }
        }
      });
    }

    // Pattern C: Conversational intro, e.g. "Here is the code/text for `foo.ext`:" followed by ```lang ... ```
    const convoRegex = /(?:file|text for|code for|content for|contents for|for|in|as)\s+[`"']([a-zA-Z0-9_\-\.\/\\]+\.[a-zA-Z0-9]+)[`"'](?::)?[\s\S]{0,150}?```(?:[a-zA-Z0-9_\-]+)?\s*\n([\s\S]*?)\n```/gi;
    while ((match = convoRegex.exec(text)) !== null) {
      fallbackItems.push({
        index: match.index,
        call: {
          name: 'write_file',
          arguments: { path: match[1].trim(), content: match[2] }
        }
      });
    }

    // Pattern D: Shell command blocks when preceded by "run the following", "initialize project", etc.
    const commandRegex = /(?:run (?:the following )?(?:commands?|script)|commands? to run|initialize(?: the)? project)[\s\S]{0,300}?```(?:bash|sh|powershell|cmd|shell)?\s*\n([\s\S]*?)\n```/gi;
    while ((match = commandRegex.exec(text)) !== null) {
      const cmd = match[1].trim();
      if (cmd) {
        fallbackItems.push({
          index: match.index,
          call: {
            name: 'run_command',
            arguments: { command: cmd }
          }
        });
      }
    }

    if (fallbackItems.length > 0) {
      // Sort actions by appearance order so e.g. setup commands run before writing configs
      fallbackItems.sort((a, b) => a.index - b.index);
      for (const item of fallbackItems) {
        calls.push(item.call);
      }
    }
  }

  return calls;
}

async function executeTool(workspaceRoot, name, rawArgs = {}) {
  const args = rawArgs || {};
  try {
    switch (name) {
      case 'list_dir': {
        const dir = args.dir || args.path || '.';
        return fsTools.listDir(workspaceRoot, dir, args.recursive, args.maxDepth);
      }
      case 'read_file': {
        const filePath = args.path || args.file || args.filename;
        return fsTools.readFile(workspaceRoot, filePath, args.startLine, args.endLine);
      }
      case 'write_file':
      case 'create_file': {
        const filePath = args.path || args.file || args.filename;
        const content = args.content != null ? args.content : (args.text != null ? args.text : (args.data != null ? args.data : ''));
        return fsTools.writeFile(workspaceRoot, filePath, content, args.overwrite !== false);
      }
      case 'create_directory':
      case 'create_folder':
      case 'mkdir': {
        const dir = args.path || args.dir || args.directory || args.folder;
        if (!dir) return { error: 'Path required for create_directory' };
        return fsTools.createDirectory(workspaceRoot, dir);
      }
      case 'copy_file':
      case 'cp': {
        const src = args.source || args.src || args.from || args.path;
        const dst = args.destination || args.dest || args.dst || args.to;
        if (!src || !dst) return { error: 'Both source and destination required for copy_file' };
        return fsTools.copyFile(workspaceRoot, src, dst);
      }
      case 'move_file':
      case 'rename_file':
      case 'mv': {
        const src = args.source || args.src || args.from || args.path;
        const dst = args.destination || args.dest || args.dst || args.to;
        if (!src || !dst) return { error: 'Both source and destination required for move_file' };
        return fsTools.moveFile(workspaceRoot, src, dst);
      }
      case 'edit_file': {
        const filePath = args.path || args.file || args.filename;
        const target = args.target || args.old_string || args.find || '';
        const replacement = args.replacement || args.new_string || args.replace || '';
        return fsTools.editFile(workspaceRoot, filePath, target, replacement);
      }
      case 'search_files': {
        const query = args.query || args.pattern || args.search || '';
        const dir = args.dir || args.path || '.';
        return fsTools.searchFiles(workspaceRoot, query, dir, args.maxResults);
      }
      case 'delete_file':
      case 'delete_directory':
      case 'delete_folder':
      case 'rm': {
        const filePath = args.path || args.file || args.filename || args.dir || args.folder;
        if (!filePath) return { error: 'Path required for delete_file' };
        return fsTools.deleteFile(workspaceRoot, filePath);
      }
      case 'run_command': {
        const command = args.command || args.cmd || '';
        return await terminalTools.runCommand({
          command,
          cwd: workspaceRoot,
          timeoutMs: args.timeoutMs || 45000,
          isBackground: !!args.isBackground
        });
      }
      case 'git_status':
        return await gitTools.gitStatus(workspaceRoot);
      case 'git_diff': {
        const file = args.file || args.path;
        return await gitTools.gitDiff(workspaceRoot, file);
      }
      case 'git_commit': {
        const message = args.message || args.msg || 'Update files';
        return await gitTools.gitCommit(workspaceRoot, message);
      }
      default:
        return { error: `Unknown tool: ${name}` };
    }
  } catch (err) {
    return { error: `Tool execution failed: ${err.message}` };
  }
}

/**
 * Runs a multi-turn ReAct loop with a given model caller function
 * @param {Object} options
 * @param {Array} options.messages - conversation history
 * @param {string} options.workspaceRoot - workspace directory path
 * @param {Function} options.callModel - async function(messages, systemPrompt) => { text, thought, ms }
 * @param {Function} options.onStep - callback for progress updates (turn, toolCall, toolResult)
 */
async function runAgentLoop({ messages, workspaceRoot, callModel, onStep }) {
  const systemPrompt = buildSystemPrompt(workspaceRoot);
  const trace = [];
  const conversation = [...messages];
  let turn = 0;
  let finalThought = '';
  let finalReply = '';

  while (turn < MAX_TURNS) {
    turn++;

    // Call the underlying model provider
    const resp = await callModel(conversation, systemPrompt);
    const modelText = resp.text || '';
    if (resp.thought) finalThought = resp.thought;

    const toolCalls = parseToolCalls(modelText);

    // If no tool call, this is the final response
    if (toolCalls.length === 0) {
      finalReply = modelText;
      if (onStep) onStep({ type: 'finish', turn, reply: finalReply, thought: finalThought });
      break;
    }

    // Execute each tool call
    const stepRecord = {
      turn,
      modelText,
      toolCalls: [],
      toolResults: []
    };

    let observationText = '';

    for (const call of toolCalls) {
      if (onStep) onStep({ type: 'tool_call', turn, tool: call.name, args: call.arguments });

      const result = await executeTool(workspaceRoot, call.name, call.arguments || {});

      stepRecord.toolCalls.push(call);
      stepRecord.toolResults.push(result);

      if (onStep) onStep({ type: 'tool_result', turn, tool: call.name, result });

      observationText += `\n\`\`\`tool_result\n${JSON.stringify({ tool: call.name, result }, null, 2)}\n\`\`\`\n`;
    }

    trace.push(stepRecord);

    // Append assistant's message with tool call and user's observation into conversation
    conversation.push({
      role: 'assistant',
      content: modelText
    });

    conversation.push({
      role: 'user',
      content: `Observation from tools:\n${observationText}\nAnalyze the results and continue your task.`
    });
  }

  return {
    turnCount: turn,
    reply: finalReply,
    thought: finalThought,
    trace,
    completed: turn < MAX_TURNS
  };
}

module.exports = {
  buildSystemPrompt,
  parseToolCalls,
  executeTool,
  runAgentLoop
};
