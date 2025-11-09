import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import * as readline from "readline";
import { config } from "dotenv";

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

async function getSession() {
    const apiId = parseInt(process.env.API_ID || "", 10);
    const apiHash = process.env.API_HASH || "";

    if (!apiId || !apiHash) {
        console.error("Please set API_ID and API_HASH environment variables");
        process.exit(1);
    }

    const stringSession = new StringSession("");
    const client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
    });

    await client.start({
        phoneNumber: async () => await question("Enter your phone number: "),
        password: async () => await question("Enter your password (if needed): "),
        phoneCode: async () => await question("Enter the code you received: "),
        onError: (err) => console.error(err),
    });

    console.log("\n✓ Successfully logged in!");
    console.log("\nYour session string:");
    console.log(client.session.save());

    rl.close();
    await client.disconnect();
}

getSession().catch(console.error);
