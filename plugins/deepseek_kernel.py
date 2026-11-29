"""
DeepSeek Kernel & DSH (Deep Sea Harness) Plugin for OmniAgent
Integrates OmniAgent's free DeepSeek & Gemini models into any Python kernel.
"""
import json
import urllib.request
import urllib.error

class DeepSeekKernelPlugin:
    def __init__(self, base_url="http://127.0.0.1:15425/v1", default_model="deepseek-flash"):
        self.base_url = base_url.rstrip("/")
        self.default_model = default_model

    def list_models(self):
        """Fetch list of all available models from OmniAgent plugin server"""
        url = f"{self.base_url}/models"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "DeepSeekKernelPlugin/1.0"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return [m.get("id") for m in data.get("data", [])]
        except Exception as e:
            return ["deepseek-flash", "deepseek-v4-pro", "gemini-4-carbon", "gemini-3.1-pro"]

    def chat(self, messages, model=None, system_prompt=None, stream=False):
        """
        Execute a chat completion through OmniAgent.
        Args:
            messages: list of dicts [{"role": "user", "content": "..."}]
            model: model ID (e.g. 'deepseek-flash', 'gemini-4-carbon')
            system_prompt: optional system instruction
            stream: boolean
        Returns:
            dict with 'content', 'model', and 'raw'
        """
        url = f"{self.base_url}/chat/completions"
        payload_messages = []
        if system_prompt:
            payload_messages.append({"role": "system", "content": system_prompt})
        payload_messages.extend(messages)

        body = json.dumps({
            "model": model or self.default_model,
            "messages": payload_messages,
            "stream": stream
        }).encode("utf-8")

        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "User-Agent": "DeepSeekKernelPlugin/1.0"
            }
        )

        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                res_data = json.loads(resp.read().decode("utf-8"))
                choice = res_data.get("choices", [{}])[0]
                content = choice.get("message", {}).get("content", "")
                thought = choice.get("thought", "")
                return {
                    "content": content,
                    "thought": thought,
                    "model": res_data.get("model", model),
                    "raw": res_data
                }
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8")
            raise RuntimeError(f"OmniAgent plugin error (HTTP {e.code}): {err_body}")
        except Exception as e:
            raise RuntimeError(f"Failed to communicate with OmniAgent: {str(e)}")


# Quick test
if __name__ == "__main__":
    plugin = DeepSeekKernelPlugin()
    print("Available models:", plugin.list_models())
    reply = plugin.chat([{"role": "user", "content": "Hello from DeepSeek Kernel!"}])
    print("Reply:", reply["content"])
