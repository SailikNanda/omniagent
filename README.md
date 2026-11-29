# ⚡ ZeroKey AI Chat (Gemini 4 & DeepSeek Web)

> A modern, zero-dependency ChatGPT-style local web client powered by **Google Gemini** and **DeepSeek**. Chat with frontier AI models for free without an official paid API key, or plug in your session cookies to unlock full Pro & Advanced tiers.

---

## 🌟 Key Features

* **Dual Engine AI:** Seamlessly switch between **Google Gemini** (Gemini 4 Hydrogen, Gemini 3.8 Flash, 3.8 Deep Thinking, Pro) and **DeepSeek** (DeepSeek V4.1 Flash, DeepSeek V4 Pro Reasoner).
* **Zero External Dependencies:** Built with pure Node.js (`https`, `crypto`, `fs`) — no bulky `node_modules` required!
* **Out-of-the-Box Anonymous Mode:** Start chatting immediately without any login, API key, or cookies.
* **Full Pro & Advanced Tier Support:** Add your Google session cookies (`__Secure-1PSID`) or DeepSeek session token to unlock full reasoning depth, longer context, and Pro models.
* **Built-in DeepSeek PoW Solver:** Integrated WebAssembly (`ds-pow.wasm`) engine automatically solves DeepSeek's cryptographic proof-of-work challenges in milliseconds.
* **100% Private & Local:** All chat histories, uploaded files, and credentials live strictly on your own computer (`data/sessions/`, `config.json`).
* **Rich Web UI:** Modern interface with Dark/Light themes, searchable chat sessions (`Ctrl+K`), Markdown code highlighting with copy buttons, image/file attachments (up to 40MB), and chat export (`.md`).
* **Offline Fallback:** If the network fails, automatically falls back to an offline local bot.

---

## 🚀 Quick Start (2 Minutes)

1. Make sure you have **Node.js 18+** installed ([nodejs.org](https://nodejs.org/)).
2. Clone or download this repository.
3. Double-click **`start.bat`** (Windows) or run in terminal:
   ```bash
   npm start
   ```
4. Open **`http://localhost:15425`** in your browser.

---

## 📖 Step-by-Step Setup Guide

### 1. Default Mode (No Setup Required)
You can chat right away! By default, the server talks to Google Gemini's web backend anonymously:
* Models like **Gemini 4 Hydrogen**, **Gemini 3.8 Flash**, **Gemini Auto**, and **Flash-Lite** work immediately with zero configuration.

---

### 2. How to Add Google Account Cookies (Unlock Gemini Pro & Paid Features)
If you have a Google account (especially Gemini Advanced / Google One AI Premium) and want to access **Gemini 3.1 Pro**, **Gemini 3.8 Deep Thinking**, and unthrottled capacity:

1. Open your browser and go to [gemini.google.com](https://gemini.google.com) (make sure you are signed in).
2. Press **`F12`** (or right-click anywhere and click *Inspect*).
3. Navigate to the **Application** tab (in Firefox: *Storage* tab).
4. In the left sidebar, expand **Cookies** → click **`https://gemini.google.com`**.
5. Find the cookie named **`__Secure-1PSID`** and copy its **Value**. *(Optional: you can also copy `__Secure-1PSIDTS`)*.
   * Format: `__Secure-1PSID=your_value_here; __Secure-1PSIDTS=your_ts_here` (or just the value itself).
6. In our ChatBot, click the **Settings** icon (sliders icon in the top right corner).
7. Paste it into the **Google Cookies** field and click **Save Cookies**.
8. Click **Test connection** — you should see `Connected (google_cookie)`.

> 💡 **Alternative (Google AI Studio Key):** If you prefer not to use cookies, you can grab a 100% free API key from [aistudio.google.com](https://aistudio.google.com) and paste it into the **Google AI Studio Key** field in Settings!

---

### 3. How to Set Up DeepSeek (DeepSeek V4.1 Flash & V4 Pro)
To chat with DeepSeek models using your free DeepSeek account:

1. Open your browser and log in at [chat.deepseek.com](https://chat.deepseek.com) (you can sign in with Google or Email).
2. Press **`F12`** to open Developer Tools and switch to the **Network** tab.
3. Type any short prompt in the DeepSeek chat or refresh the page.
4. In the Network filter, look for a request named **`completion`**, **`create_pow_challenge`**, or **`current`**.
5. Click on the request → open the **Headers** tab → scroll down to **Request Headers**.
6. Copy the value of the **`authorization`** header (starts with `Bearer ...`).
7. In our ChatBot, open **Settings** (top right sliders icon).
8. Paste the token into the **DeepSeek login token** field and click **Save**.
9. Click **Test connection** — it should show `Connection works`.

Now select `deepseek-flash` or `deepseek-v4-pro` from the model dropdown and enjoy!

---

## 🤖 Supported Models

| Model ID | Provider | Mode / Type | Best For |
| :--- | :---: | :---: | :--- |
| **`gemini-4-hydrogen`** | Gemini | Fast / High-Eff | Everyday high-speed coding, agentic tasks, and analysis |
| **`gemini-3.8-flash`** | Gemini | Fast / Logic | Fast responses, software engineering, and general Q&A |
| **`gemini-3.8-thinking`** | Gemini | Deep Reasoning | Complex math, logic puzzles, step-by-step reasoning |
| **`gemini-3.1-pro`** | Gemini | Frontier Pro | Heavy-duty codebases & deep documents *(requires Google cookie or key)* |
| **`gemini-auto`** | Gemini | Auto Selection | Google dynamically selects the optimal model tier |
| **`gemini-3.5-flash-lite`**| Gemini | Free Tier | Ultra-stable fallback, 100% guaranteed free |
| **`deepseek-flash`** | DeepSeek | MoE Hybrid | Latest DeepSeek V4.1 Flash (fast, 1M context) |
| **`deepseek-v4-pro`** | DeepSeek | Flagship Reasoning | Deep chain-of-thought logic and heavy programming |
| **`local`** | Local | Offline Bot | Built-in offline fallback when no internet connection is present |

---

## 📁 Project Architecture

```
├── server.js              # High-performance HTTP server (zero external dependencies)
├── providers/
│   ├── gemini-web.js      # Gemini StreamGenerate web client & Google AI Studio driver
│   ├── deepseek-web.js    # DeepSeek web API client with session management
│   ├── ds-pow.wasm        # WebAssembly DeepSeekHashV1 proof-of-work solver
│   └── model-watch.js     # Latency & throughput tracking per model
├── public/                # Modern responsive Web UI
│   ├── index.html         # Single-page interface & settings modal
│   ├── style.css          # Dark / Light theme styling
│   └── app.js             # Client-side state, streaming, shortcuts
├── config.json            # Local user configurations & tokens (git-ignored)
├── models.json            # Dynamic model definitions & mapping (hot-reloaded)
├── data/sessions/         # Locally stored chat sessions (JSON, git-ignored)
└── uploads/               # Locally stored user attachments (git-ignored)
```

---

## 🔒 Privacy & Security

* **No Telemetry:** We collect zero data. Everything stays on `127.0.0.1`.
* **Git-Ignored Secrets:** Your `config.json` (containing your personal tokens/cookies) and `data/` directory are git-ignored and never committed or transmitted to any third party.
* **LAN Access:** By default, the server binds to `127.0.0.1`. If you want to access it from your phone on the same Wi-Fi, change `"host": "0.0.0.0"` in `config.json`.

---

## 📜 License

MIT License — free for personal and open-source use.
