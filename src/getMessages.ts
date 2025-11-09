import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { config } from "dotenv";
import * as fs from "fs";
import * as readline from "readline";

config();

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});

function question(query: string): Promise<string> {
    return new Promise((resolve) => {
        rl.question(query, resolve);
    });
}

async function getMessages() {
    const apiId = parseInt(process.env.API_ID || "", 10);
    const apiHash = process.env.API_HASH || "";
    const sessionString = process.env.SESSION_STRING || "";

    if (!apiId || !apiHash) {
        console.error("Please set API_ID and API_HASH in .env file");
        process.exit(1);
    }

    if (!sessionString) {
        console.error("Please set SESSION_STRING in .env file");
        console.error("Run 'npm run get-session' first to get your session string");
        process.exit(1);
    }

    const stringSession = new StringSession(sessionString);
    const client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
    });

    await client.connect();

    const chatId = await question("Enter chat ID: ");
    rl.close();

    console.log("Fetching messages...");

    const messages = [];
    let offsetId = 0;

    while (true) {
        const result = await client.getMessages(chatId, {
        limit: 100,
        offsetId: offsetId,
        });

        if (result.length === 0) break;

        messages.push(...result);
        offsetId = result[result.length - 1]?.id || 0;

        console.log(`Fetched ${messages.length} messages...`);

        if (result.length < 100) break;
    }

    // Sort by date ascending
    messages.sort((a, b) => a.date - b.date);

    console.log(`Total messages: ${messages.length}`);
    console.log("Generating HTML...");

    const html = generateHtml(messages, chatId);
    const filename = `chat_${chatId}_${Date.now()}.html`;

    fs.writeFileSync(filename, html, "utf-8");

    console.log(`\n✓ Messages saved to ${filename}`);

    await client.disconnect();
}

function generateHtml(messages: any[], chatId: string): string {
    const messagesHtml = messages
        .map((msg) => {
        const date = new Date(msg.date * 1000).toLocaleString();
        const sender = msg.sender?.firstName || msg.sender?.username || "Unknown";
        const text = escapeHtml(msg.message || "[No text]");

        return `
        <div class="message">
            <div class="message-header">
            <span class="sender">${escapeHtml(sender)}</span>
            <span class="date">${date}</span>
            </div>
            <div class="message-text">${text}</div>
        </div>`;
        })
        .join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Chat ${escapeHtml(chatId)} - Messages</title>
    <style>
        * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        }
        body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        background: #f5f5f5;
        padding: 20px;
        }
        .container {
        max-width: 900px;
        margin: 0 auto;
        background: white;
        border-radius: 8px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        padding: 30px;
        }
        h1 {
        color: #333;
        margin-bottom: 30px;
        padding-bottom: 15px;
        border-bottom: 2px solid #e0e0e0;
        }
        .message {
        padding: 15px;
        margin-bottom: 15px;
        background: #fafafa;
        border-radius: 6px;
        border-left: 3px solid #2196F3;
        }
        .message-header {
        display: flex;
        justify-content: space-between;
        margin-bottom: 8px;
        font-size: 14px;
        }
        .sender {
        font-weight: 600;
        color: #2196F3;
        }
        .date {
        color: #666;
        }
        .message-text {
        color: #333;
        line-height: 1.5;
        white-space: pre-wrap;
        word-wrap: break-word;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Chat ${escapeHtml(chatId)} - ${messages.length} Messages</h1>
        ${messagesHtml}
    </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
    const map: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
    };
    return text.replace(/[&<>"']/g, (m) => map[m] || m);
}

getMessages().catch(console.error);
