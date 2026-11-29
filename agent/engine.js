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

  return `You are OmniAgent, a world-class autonomous software engineer operating inside an active workspace.
Workspace Root: ${workspaceRoot}

You have direct access to the environment through tools. When given a coding task:
1. Explore the existing codebase if needed (list_dir, read_file, search_files).
2. Plan your approach clearly.
3. Make changes or create files (write_file, edit_file).
4. Run commands or tests to verify your changes (run_command).
5. Self-correct if errors occur.
6. Provide a concise, clear final explanation when the task is complete.

### Available Tools:
1. list_dir: {"dir": string, "recursive": boolean, "maxDepth": number}
2. read_file: {"path": string, "startLine": number, "endLine": number}
3. write_file: {"path": string, "content": string, "overwrite": boolean}
4. edit_file: {"path": string, "target": string, "replacement": string}
5. search_files: {"query": string, "dir": string}
6. delete_file: {"path": string}
7. run_command: {"command": string, "isBackground": boolean, "timeoutMs": number}
8. git_status: {}
9. git_diff: {"file": string}
10. git_commit: {"message": string}

${skillList ? `\n### Available Skills:\n${skillList}\n` : ''}

### Tool Call Format:
Whenever you need to call a tool, output a fenced block exactly like this:
\`\`\`tool_call
{
  "name": "run_command",
  "arguments": {
    "command": "npm test"
  }
}
\`\`\`

Rules:
- You may output explanation/thinking before or after the tool call.
- Always provide valid JSON inside the tool_call code block.
- When you receive a tool_result, inspect the output carefully. If an error occurred, diagnose and fix it.
- When the goal is fully achieved and no more tools are needed, do NOT call any tools; output your final response to the user.
- Reply in the same language as the user's message.`;
}

function parseToolCalls(text) {
  const calls = [];
  if (!text || typeof text !== 'string') return calls;

  // Regex to match ```tool_call ... ``` or <tool_call> ... </tool_call>
  const fenceRegex = /```(?:tool_call|json:tool_call)\s*\n([\s\S]*?)\n```/g;
  let match;
  while ((match = fenceRegex.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed && parsed.name) {
        calls.push(parsed);
      }
    } catch (e) {
      // try to extract JSON from text inside fence
      const inner = match[1].trim();
      const firstBrace = inner.indexOf('{');
      const lastBrace = inner.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1) {
        try {
          const parsed = JSON.parse(inner.slice(firstBrace, lastBrace + 1));
          if (parsed && parsed.name) calls.push(parsed);
        } catch {}
      }
    }
  }

  // Fallback: check for <tool_call> tags
  if (calls.length === 0) {
    const xmlRegex = /<tool_call>([\s\S]*?)<\/tool_call>/g;
    while ((match = xmlRegex.exec(text)) !== null) {
      try {
        const parsed = JSON.parse(match[1].trim());
        if (parsed && parsed.name) calls.push(parsed);
      } catch {}
    }
  }

  return calls;
}

async function executeTool(workspaceRoot, name, args = {}) {
  try {
    switch (name) {
      case 'list_dir':
        return fsTools.listDir(workspaceRoot, args.dir, args.recursive, args.maxDepth);
      case 'read_file':
        return fsTools.readFile(workspaceRoot, args.path, args.startLine, args.endLine);
      case 'write_file':
        return fsTools.writeFile(workspaceRoot, args.path, args.content, args.overwrite !== false);
      case 'edit_file':
        return fsTools.editFile(workspaceRoot, args.path, args.target, args.replacement);
      case 'search_files':
        return fsTools.searchFiles(workspaceRoot, args.query, args.dir, args.maxResults);
      case 'delete_file':
        return fsTools.deleteFile(workspaceRoot, args.path);
      case 'run_command':
        return await terminalTools.runCommand({
          command: args.command,
          cwd: workspaceRoot,
          timeoutMs: args.timeoutMs || 45000,
          isBackground: !!args.isBackground
        });
      case 'git_status':
        return await gitTools.gitStatus(workspaceRoot);
      case 'git_diff':
        return await gitTools.gitDiff(workspaceRoot, args.file);
      case 'git_commit':
        return await gitTools.gitCommit(workspaceRoot, args.message);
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
