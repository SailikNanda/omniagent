/**
 * OmniAgent Kernel Plugin & OpenAI-Compatible Adapter
 * Allows DeepSeek Kernel, DSH (Deep Sea Harness), LangChain, AutoGen, Cline,
 * or any custom agent framework to use OmniAgent models as a drop-in plugin.
 */
const geminiWeb = require('../providers/gemini-web');
const deepseekWeb = require('../providers/deepseek-web');
const fs = require('fs');
const path = require('path');

function getAvailableModels(config) {
  const models = [
    // DeepSeek models
    { id: 'deepseek-flash', object: 'model', created: 1700000000, owned_by: 'deepseek-web', desc: 'DeepSeek V4.1 Flash' },
    { id: 'deepseek-v4-pro', object: 'model', created: 1700000000, owned_by: 'deepseek-web', desc: 'DeepSeek V4 Pro' },
    { id: 'deepseek-chat', object: 'model', created: 1700000000, owned_by: 'deepseek-web', desc: 'DeepSeek Chat' },
    { id: 'deepseek-reasoner', object: 'model', created: 1700000000, owned_by: 'deepseek-web', desc: 'DeepSeek Reasoner (Thinking)' },

    // Gemini models
    { id: 'gemini-4-carbon', object: 'model', created: 1700000000, owned_by: 'gemini-web', desc: 'Gemini 4 Carbon Pro' },
    { id: 'gemini-4-argon', object: 'model', created: 1700000000, owned_by: 'gemini-web', desc: 'Gemini 4 Argon' },
    { id: 'gemini-4-hydrogen', object: 'model', created: 1700000000, owned_by: 'gemini-web', desc: 'Gemini 4 Hydrogen' },
    { id: 'gemini-4-neon', object: 'model', created: 1700000000, owned_by: 'gemini-web', desc: 'Gemini 4 Neon' },
    { id: 'gemini-3.1-pro', object: 'model', created: 1700000000, owned_by: 'gemini-web', desc: 'Gemini 3.1 Pro' },
    { id: 'gemini-3.8-flash', object: 'model', created: 1700000000, owned_by: 'gemini-web', desc: 'Gemini 3.8 Flash' }
  ];
  return models;
}

/**
 * Executes a chat completion through the underlying provider
 */
async function chatCompletion({ model, messages, config, uploadsDir }) {
  const modelName = model || config.default_model || 'deepseek-flash';
  const runtimeConfig = { ...config, uploads_dir: uploadsDir || path.join(__dirname, '..', 'uploads') };

  const isDeepSeek = modelName.toLowerCase().startsWith('deepseek');

  // Separate system prompt if provided
  let systemPrompt = '';
  const cleanMessages = [];
  for (const m of (messages || [])) {
    if (m.role === 'system') {
      systemPrompt += (systemPrompt ? '\n\n' : '') + m.content;
    } else {
      cleanMessages.push(m);
    }
  }

  const customConfig = {
    ...runtimeConfig,
    system_prompt: systemPrompt || config.system_prompt,
    sessionId: 'plugin_' + Date.now()
  };

  let result;
  if (isDeepSeek) {
    result = await deepseekWeb.chat(cleanMessages, modelName, customConfig);
  } else {
    result = await geminiWeb.chat(cleanMessages, modelName, customConfig);
  }

  return {
    id: 'chatcmpl-' + Math.random().toString(36).slice(2, 12),
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: modelName,
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: result.text || ''
        },
        thought: result.thought || undefined,
        finish_reason: 'stop'
      }
    ],
    usage: {
      prompt_tokens: Math.round((cleanMessages.reduce((acc, m) => acc + (m.content || '').length, 0)) / 4),
      completion_tokens: Math.round(((result.text || '').length) / 4),
      total_tokens: Math.round(((result.text || '').length + 50) / 4)
    }
  };
}

/**
 * Handles incoming /v1 HTTP requests (OpenAI specification)
 */
async function handleV1Request(req, res, url, config, uploadsDir) {
  const pathname = url.pathname.replace(/\/+$/, '');
  const method = req.method;

  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');

  if (method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  // 1. GET /v1/models
  if (pathname === '/v1/models' && method === 'GET') {
    const list = getAvailableModels(config);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ object: 'list', data: list }));
    return;
  }

  // 2. GET /v1/models/:model
  if (pathname.startsWith('/v1/models/') && method === 'GET') {
    const modelId = pathname.slice('/v1/models/'.length);
    const list = getAvailableModels(config);
    const found = list.find((m) => m.id.toLowerCase() === modelId.toLowerCase()) || {
      id: modelId,
      object: 'model',
      created: 1700000000,
      owned_by: 'omniagent'
    };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(found));
    return;
  }

  // 3. POST /v1/chat/completions
  if (pathname === '/v1/chat/completions' && method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', async () => {
      let data = {};
      try {
        data = JSON.parse(body || '{}');
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Invalid JSON body', type: 'invalid_request_error' } }));
        return;
      }

      const model = data.model || config.default_model || 'deepseek-flash';
      const messages = data.messages || [];
      const stream = !!data.stream;

      try {
        const response = await chatCompletion({ model, messages, config, uploadsDir });

        if (stream) {
          // SSE stream format
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive'
          });

          const chunkId = response.id;
          const content = response.choices[0].message.content || '';

          // Stream chunks in words for realistic latency
          const words = content.split(' ');
          for (let i = 0; i < words.length; i++) {
            const piece = (i === 0 ? '' : ' ') + words[i];
            const chunkObj = {
              id: chunkId,
              object: 'chat.completion.chunk',
              created: response.created,
              model,
              choices: [
                {
                  index: 0,
                  delta: { content: piece },
                  finish_reason: i === words.length - 1 ? 'stop' : null
                }
              ]
            };
            res.write(`data: ${JSON.stringify(chunkObj)}\n\n`);
          }
          res.write('data: [DONE]\n\n');
          res.end();
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(response));
        }
      } catch (err) {
        console.error('Plugin completions error:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: err.message, type: 'api_error' } }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: { message: `Route not found: ${pathname}`, type: 'invalid_request_error' } }));
}

module.exports = {
  getAvailableModels,
  chatCompletion,
  handleV1Request
};
