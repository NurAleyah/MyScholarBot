# MYScholarbot

A local Telegram scholarship Q&A bot. It searches only the approved scholarship PDF you provide. It does not browse the internet, store chat messages, or ask students for IC numbers, bank details, passwords, or addresses.

## What you need

- Node.js 20 or newer
- A Telegram bot token from `@BotFather`
- The approved knowledge-base PDF
- Optional: [Ollama](https://ollama.com/) for natural-language Bahasa Melayu and English responses

## Set up

1. In Telegram, message `@BotFather`, use `/newbot`, and save the token privately.
2. In this folder, run:

   ```powershell
   npm install
   New-Item -ItemType File .env
   ```

3. Open `.env` and fill in only these values:

   ```dotenv
   TELEGRAM_BOT_TOKEN=your-token-from-botfather
   KNOWLEDGE_PDF_PATH=C:\\Users\\your-name\\Downloads\\Malaysian_Scholarship_Knowledge_Base_2026.pdf
   ```

4. Start the bot:

   ```powershell
   npm start
   ```

5. Open your Telegram bot and send `/start`.

## Optional: better conversational replies with Ollama

Without an AI model, the bot returns the most relevant exact excerpts from the approved PDF. This is the safest no-cloud mode.

To turn on natural-language answers locally:

1. Install Ollama from its official website.
2. In PowerShell, run `ollama pull qwen2.5:1.5b`.
3. Add this to `.env`:

   ```dotenv
   OLLAMA_MODEL=qwen2.5:1.5b
   ```

4. Restart the bot.

The model receives only the student's current question and the retrieved excerpts. It is instructed to use no information outside those excerpts.

## Deploying the bot so it stays online

The current local setup stops when the computer is off. To deploy it:

1. Copy the approved PDF into `data/Malaysian_Scholarship_Knowledge_Base_2026.pdf`.
2. In the cloud host's environment-variable settings, set:

   ```dotenv
   TELEGRAM_BOT_TOKEN=your-private-token
   KNOWLEDGE_PDF_PATH=./data/Malaysian_Scholarship_Knowledge_Base_2026.pdf
   PORT=3000
   OLLAMA_BASE_URL=https://your-hosted-model-endpoint
   OLLAMA_MODEL=your-model-name
   MAX_SOURCE_EXCERPTS=1
   ```

3. Build and run the included Docker image. The host can check `GET /health` to confirm that the bot has started.

   ```powershell
   docker build -t myscholarbot .
   docker run --env-file .env -p 3000:3000 myscholarbot
   ```

4. Use exactly one running bot instance with this Telegram token. Do not run the local bot and the deployed bot at the same time.

For cloud hosting, local Ollama at `127.0.0.1` will not work. Use a hosted model endpoint or run Ollama alongside the bot on a VPS.

## Telegram Mini App

The `telegram-mini-app` folder contains a student-facing form for Telegram. It sends a student's education level, income category, and course interest back to MYScholarbot, which replies in the Telegram chat.

After the Mini App is published, add its public HTTPS URL to your local `.env` and restart the bot:

```dotenv
TELEGRAM_WEB_APP_URL=https://your-mini-app-url
```

The bot then configures an **Open MYScholarbot** menu button in Telegram. The Mini App remains available online, but the bot still needs your laptop to be on to generate its reply.

## Commands

- `/start` - welcome and privacy reminder
- `/sources` - show the loaded source document
- `/interests` - learn how to ask for STEM, business, or public-administration options
- `/help` - show how to ask a question

## Important safety and maintenance notes

- Never send the BotFather token in chat, screenshots, or commits. If it leaks, revoke it in BotFather and create a new one.
- The bot uses long polling, so it needs one always-running process. It can run on a cloud worker or VPS; HTTPS webhook support is optional and can be added later.
- Update the PDF when providers change rules, coverage, eligibility, or deadlines. The bot tells students to verify current information on the official provider site.
- Test English, Bahasa Melayu, and mixed-language questions before sharing the bot with students.

