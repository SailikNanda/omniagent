# OmniAgent Model Plugin System

OmniAgent serves as a local, free, zero-cost AI model provider plugin for **DeepSeek Kernel**, **DSH (Deep Sea Harness)**, **Cline**, **Aider**, **Cursor**, **Continue.dev**, or any custom agent kernel.

It bridges both **DeepSeek Web** (V4 Pro, Flash, Chat, Reasoner) and **Gemini Web** (Carbon, Argon, Hydrogen, 3.1 Pro, etc.) into standard, robust plugin interfaces.

---

## 1. OpenAI-Compatible API Endpoint

OmniAgent exposes an industry-standard OpenAI API endpoint running locally:
* **Base URL:** `http://127.0.0.1:15425/v1`
* **API Key:** Any string (e.g. `omniagent`)
* **Endpoints:**
  * `GET /v1/models` — Lists all available models
  * `POST /v1/chat/completions` — Standard chat completion (supports streaming & JSON)

### Using with Python (DeepSeek Kernel, DSH, OpenAI SDK)
```python
import openai

client = openai.OpenAI(
    base_url="http://127.0.0.1:15425/v1",
    api_key="omniagent"
)

response = client.chat.completions.create(
    model="deepseek-flash",  # or "deepseek-v4-pro", "gemini-4-carbon", etc.
    messages=[
        {"role": "system", "content": "You are a coding assistant."},
        {"role": "user", "content": "Write a python function to fetch weather data."}
    ]
)

print(response.choices[0].message.content)
```

---

## 2. Direct Python Plugin (`plugins/deepseek_kernel.py`)

You can import and use the plugin directly in any Python script or DSH kernel without external dependencies:

```python
from plugins.deepseek_kernel import DeepSeekKernelPlugin

plugin = DeepSeekKernelPlugin(base_url="http://127.0.0.1:15425/v1")

# List all models
print(plugin.list_models())

# Chat with DeepSeek Flash
reply = plugin.chat(
    messages=[{"role": "user", "content": "Explain async/await in JavaScript."}],
    model="deepseek-flash"
)
print(reply["content"])
```

---

## 3. Direct Node.js Plugin (`plugins/deepseek-kernel.js`)

In any Node.js agent or kernel:

```javascript
const DeepSeekKernelPlugin = require('./plugins/deepseek-kernel');

const kernel = new DeepSeekKernelPlugin({ defaultModel: 'deepseek-flash' });

async function run() {
  const reply = await kernel.chat([
    { role: 'user', content: 'Generate a Dockerfile for a Node.js 20 app.' }
  ]);
  console.log(reply.content);
}

run();
```

---

## 4. Hooking into Cline / Continue.dev / Cursor / Aider

In any tool that accepts a custom OpenAI-compatible provider:
1. **Provider:** OpenAI Compatible
2. **API Base URL:** `http://localhost:15425/v1`
3. **API Key:** `omniagent`
4. **Model ID:** `deepseek-flash` (or `gemini-4-carbon`)
