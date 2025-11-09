import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { config } from "dotenv";
import { Api } from "telegram";

config();

async function getChats() {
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

    console.log("Fetching your chats...\n");

    const dialogs = await client.getDialogs({ limit: 100 });

    console.log(`Found ${dialogs.length} chats:\n`);

    dialogs.forEach((dialog, index) => {
        const entity = dialog.entity;
        const name = dialog.title || dialog.name || "Unknown";
        const id = dialog.id;
        const isGroup = dialog.isGroup;
        const isChannel = dialog.isChannel;
        const isUser = dialog.isUser;

        let type = "Unknown";
        if (isUser) type = "User";
        else if (isChannel) type = "Channel";
        else if (isGroup) type = "Group";

        console.log(`${index + 1}. ${name}`);
        console.log(`   ID: ${id}`);
        console.log(`   Type: ${type}`);
        console.log("");
    });

    await client.disconnect();
}

getChats().catch(console.error);
