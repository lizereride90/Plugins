import { React, ReactNative as RN } from "@vendetta/metro/common";
import { registerCommand, sendBotMessage } from "@vendetta/commands";
import { storage } from "@vendetta/plugin";
import { showToast } from "@vendetta/ui/toasts";

const MODEL = "llama-3.1-8b-instant";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const STRING_OPTION = 3;

type CommandArg = {
  name?: string;
  value?: string;
};

type CommandContext = {
  channel?: { id?: string };
  channelId?: string;
};

type GroqResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
  error?: {
    message?: string;
  };
};

let unregisterCommand: undefined | (() => void);

function getChannelId(ctx: CommandContext) {
  return ctx?.channel?.id ?? ctx?.channelId;
}

function readPrompt(args: CommandArg[] | Record<string, string>) {
  if (Array.isArray(args)) {
    const picked = args.find((arg) => arg.name === "text" || arg.name === "prompt") ?? args[0];
    return String(picked?.value ?? "").trim();
  }

  return String(args?.text ?? args?.prompt ?? "").trim();
}

function reply(ctx: CommandContext, content: string) {
  const channelId = getChannelId(ctx);

  if (!channelId) {
    showToast(content.slice(0, 90), 1);
    return;
  }

  sendBotMessage(channelId, {
    username: "AskAI",
    content,
  });
}

function maskKey(key?: string) {
  if (!key) return "No API key saved";
  if (key.length <= 10) return "Groq API key saved";
  return `${key.slice(0, 6)}...${key.slice(-4)}`;
}

async function askGroq(prompt: string) {
  const apiKey = String(storage.groqApiKey ?? "").trim();
  if (!apiKey) {
    throw new Error("No Groq API key saved. Run `/ask setup YOUR_GROQ_API_KEY` first.");
  }

  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: storage.model || MODEL,
      temperature: 0.7,
      max_tokens: 700,
      messages: [
        {
          role: "system",
          content:
            "You are AskAI inside Discord. Answer clearly and keep replies compact unless the user asks for detail.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    }),
  });

  const data = (await response.json()) as GroqResponse;
  if (!response.ok) {
    throw new Error(data?.error?.message || `Groq request failed with HTTP ${response.status}.`);
  }

  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Groq returned an empty response.");

  return text;
}

async function runCommand(args: CommandArg[] | Record<string, string>, ctx: CommandContext) {
  const prompt = readPrompt(args);

  if (!prompt) {
    reply(ctx, "Usage: `/ask setup YOUR_GROQ_API_KEY` or `/ask your question here`.");
    return;
  }

  if (prompt.toLowerCase() === "clear") {
    delete storage.groqApiKey;
    reply(ctx, "AskAI Groq API key cleared.");
    return;
  }

  if (prompt.toLowerCase() === "status") {
    reply(ctx, `AskAI status: ${maskKey(storage.groqApiKey)}. Model: ${storage.model || MODEL}`);
    return;
  }

  if (prompt.toLowerCase().startsWith("setup ")) {
    const key = prompt.slice(6).trim();
    if (!key) {
      reply(ctx, "Usage: `/ask setup YOUR_GROQ_API_KEY`.");
      return;
    }

    storage.groqApiKey = key;
    reply(ctx, "AskAI setup complete. You can now use `/ask your question`.");
    return;
  }

  reply(ctx, "Thinking...");

  try {
    const answer = await askGroq(prompt);
    reply(ctx, answer.length > 1900 ? `${answer.slice(0, 1890)}...` : answer);
  } catch (error) {
    reply(ctx, `AskAI error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function Settings() {
  const [savedKey, setSavedKey] = React.useState(maskKey(storage.groqApiKey));

  return (
    <RN.ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <RN.Text style={styles.title}>AskAI</RN.Text>
      <RN.Text style={styles.body}>
        Use /ask setup YOUR_GROQ_API_KEY once, then ask with /ask your question.
      </RN.Text>
      <RN.View style={styles.panel}>
        <RN.Text style={styles.label}>Groq key</RN.Text>
        <RN.Text style={styles.value}>{savedKey}</RN.Text>
        <RN.TouchableOpacity
          activeOpacity={0.75}
          style={styles.button}
          onPress={() => {
            delete storage.groqApiKey;
            setSavedKey(maskKey(undefined));
            showToast("AskAI key cleared", 2);
          }}
        >
          <RN.Text style={styles.buttonText}>Clear saved key</RN.Text>
        </RN.TouchableOpacity>
      </RN.View>
      <RN.Text style={styles.hint}>Commands: /ask setup, /ask status, /ask clear, /ask prompt</RN.Text>
    </RN.ScrollView>
  );
}

function onLoad() {
  unregisterCommand = registerCommand({
    name: "ask",
    displayName: "ask",
    description: "Ask Groq AI a question.",
    displayDescription: "Ask Groq AI a question.",
    options: [
      {
        name: "text",
        displayName: "text",
        description: "Use setup KEY, status, clear, or your question.",
        displayDescription: "Use setup KEY, status, clear, or your question.",
        type: STRING_OPTION,
        required: true,
      },
    ],
    execute: runCommand,
  });
}

function onUnload() {
  unregisterCommand?.();
  unregisterCommand = undefined;
}

export default {
  onLoad,
  onUnload,
  settings: Settings,
};

const styles = RN.StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#111214",
  },
  content: {
    padding: 14,
  },
  title: {
    color: "#f4f4f5",
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 8,
  },
  body: {
    color: "#b7bbc6",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  panel: {
    backgroundColor: "#1d1f25",
    borderColor: "#343741",
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  label: {
    color: "#8f96a3",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
    textTransform: "uppercase",
  },
  value: {
    color: "#f4f4f5",
    fontSize: 15,
    marginBottom: 12,
  },
  button: {
    alignItems: "center",
    backgroundColor: "#ed4245",
    borderRadius: 8,
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  buttonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  hint: {
    color: "#8f96a3",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
});
