import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { config } from "dotenv";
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

async function cleanMessages() {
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

    const me = await client.getMe();
    const myId = me.id;

    const chatId = await question("Enter chat ID: ");
    
    console.log("Loading chat...");
    
    // First, load dialogs to populate entity cache
    await client.getDialogs({ limit: 100 });
    
    // Try to get the entity
    let entity;
    try {
        entity = await client.getEntity(chatId);
    } catch (error) {
        console.error("Could not find chat. Make sure you have a conversation with this user/chat.");
        rl.close();
        await client.disconnect();
        return;
    }

    const confirm = await question(
        "Are you sure you want to delete all YOUR messages in this chat? (yes/no): "
    );

    rl.close();

    if (confirm.toLowerCase() !== "yes") {
        console.log("Cancelled.");
        await client.disconnect();
        return;
    }

    console.log("Fetching your messages...");

    const messages = [];

    // Use async iterator to fetch messages
    for await (const message of client.iterMessages(entity, { limit: undefined })) {
        if (message.senderId?.toString() === myId.toString()) {
            messages.push(message);
            if (messages.length % 100 === 0) {
                console.log(`Found ${messages.length} your messages...`);
            }
        }
    }

    console.log(`Found total ${messages.length} your messages.`);

    if (messages.length === 0) {
        console.log("No messages found to delete.");
        await client.disconnect();
        return;
    }

    console.log(`\nDeleting ${messages.length} messages...`);

    const messageIds = messages.map((m) => m.id);
    let deleted = 0;

    // Delete in batches of 100
    for (let i = 0; i < messageIds.length; i += 100) {
        const batch = messageIds.slice(i, i + 100);
        await client.deleteMessages(entity, batch, { revoke: true });
        deleted += batch.length;
        console.log(`Deleted ${deleted}/${messageIds.length} messages...`);
    }

    console.log(`\n✓ Successfully deleted ${deleted} messages!`);

    await client.disconnect();
}

cleanMessages().catch(console.error);
