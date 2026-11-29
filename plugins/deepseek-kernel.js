/**
 * DeepSeek Kernel Plugin for Node.js / JavaScript
 * Exportable module to integrate OmniAgent models into any JS Agent kernel.
 */
const { chatCompletion, getAvailableModels } = require('./kernel-adapter');
const path = require('path');
const fs = require('fs');

class DeepSeekKernelPlugin {
  constructor(options = {}) {
    this.configPath = options.configPath || path.join(__dirname, '..', 'config.json');
    this.defaultModel = options.defaultModel || 'deepseek-flash';
  }

  getConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        return JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
      }
    } catch {}
    return { default_model: this.defaultModel };
  }

  getModels() {
    return getAvailableModels(this.getConfig()).map((m) => m.id);
  }

  async chat(messages, options = {}) {
    const config = this.getConfig();
    const model = options.model || this.defaultModel;
    const systemPrompt = options.systemPrompt || '';

    const formattedMessages = [];
    if (systemPrompt) {
      formattedMessages.push({ role: 'system', content: systemPrompt });
    }
    formattedMessages.push(...messages);

    const resp = await chatCompletion({
      model,
      messages: formattedMessages,
      config
    });

    const choice = resp.choices && resp.choices[0];
    return {
      content: choice?.message?.content || '',
      thought: choice?.thought || '',
      model: resp.model,
      raw: resp
    };
  }
}

module.exports = DeepSeekKernelPlugin;
