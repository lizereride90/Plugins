import { React, ReactNative as RN } from "@vendetta/metro/common";
import { registerCommand, sendBotMessage } from "@vendetta/commands";
import { storage } from "@vendetta/plugin";
import { showToast } from "@vendetta/ui/toasts";

const MODEL = "llama-3.1-8b-instant";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const SUB_COMMAND = 1;
const CHAT_INPUT = 1;
const BUILT_IN_TEXT = 1;
const STRING_OPTION = 3;

type CommandArg = {
  name?: string;
  value?: string;
  options?: CommandArg[];
};

type CommandContext = {
  channel?: { id?: string };
  channelId?: string;
};

type ParsedCommand = {
  action: string;
  value: string;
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

function findValue(options: CommandArg[] | undefined, names: string[]) {
  const picked = options?.find((option) => names.includes(String(option.name)));
  return String(picked?.value ?? "").trim();
}

function parseCommand(args: CommandArg[] | Record<string, string>): ParsedCommand {
  if (Array.isArray(args)) {
    const subcommand = args.find((arg) => arg.options || ["setup", "prompt", "status", "clear"].includes(String(arg.name)));

    if (subcommand?.name === "setup") return { action: "setup", value: "" };
    if (subcommand?.name === "status") return { action: "status", value: "" };
    if (subcommand?.name === "clear") return { action: "clear", value: "" };

    if (subcommand?.name === "prompt") {
      return { action: "prompt", value: findValue(subcommand.options, ["question", "prompt", "text"]) };
    }

    const legacyText = findValue(args, ["text", "prompt", "question"]);
    return { action: "prompt", value: legacyText };
  }

  const action = String(args?.action ?? args?.subcommand ?? "prompt").trim() || "prompt";
  const value = String(args?.question ?? args?.prompt ?? args?.text ?? "").trim();
  return { action, value };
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
    throw new Error("No Groq API key saved. Open AskAI settings with the wrench and save your key first.");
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
  const command = parseCommand(args);

  if (command.action === "clear") {
    delete storage.groqApiKey;
    reply(ctx, "AskAI Groq API key cleared.");
    return;
  }

  if (command.action === "status") {
    reply(ctx, `AskAI status: ${maskKey(storage.groqApiKey)}. Model: ${storage.model || MODEL}`);
    return;
  }

  if (command.action === "setup") {
    reply(ctx, "Open the AskAI wrench/settings page and paste your Groq API key there. Slash-command fields can reject API key text on some clients.");
    return;
  }

  if (!command.value) {
    reply(ctx, "Use `/ask prompt` and put your question in the question field.");
    return;
  }

  reply(ctx, "Thinking...");

  try {
    const answer = await askGroq(command.value);
    reply(ctx, answer.length > 1900 ? `${answer.slice(0, 1890)}...` : answer);
  } catch (error) {
    reply(ctx, `AskAI error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function Settings() {
  const [savedKey, setSavedKey] = React.useState(maskKey(storage.groqApiKey));
  const [keyInput, setKeyInput] = React.useState("");

  const saveKey = () => {
    const nextKey = keyInput.trim();
    if (!nextKey) {
      showToast("Paste a Groq API key first", 1);
      return;
    }

    storage.groqApiKey = nextKey;
    setSavedKey(maskKey(nextKey));
    setKeyInput("");
    showToast("AskAI key saved", 2);
  };

  return (
    <RN.ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <RN.Text style={styles.title}>AskAI</RN.Text>
      <RN.Text style={styles.body}>
        Save your Groq API key here, then use /ask prompt in any channel.
      </RN.Text>
      <RN.View style={styles.panel}>
        <RN.Text style={styles.label}>Groq key</RN.Text>
        <RN.Text style={styles.value}>{savedKey}</RN.Text>
        <RN.TextInput
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="gsk_..."
          placeholderTextColor="#777d8a"
          secureTextEntry={true}
          style={styles.input}
          value={keyInput}
          onChangeText={setKeyInput}
        />
        <RN.TouchableOpacity activeOpacity={0.75} style={styles.button} onPress={saveKey}>
          <RN.Text style={styles.buttonText}>Save key</RN.Text>
        </RN.TouchableOpacity>
        <RN.TouchableOpacity
          activeOpacity={0.75}
          style={[styles.button, styles.clearButton]}
          onPress={() => {
            delete storage.groqApiKey;
            setSavedKey(maskKey(undefined));
            setKeyInput("");
            showToast("AskAI key cleared", 2);
          }}
        >
          <RN.Text style={styles.buttonText}>Clear saved key</RN.Text>
        </RN.TouchableOpacity>
      </RN.View>
      <RN.Text style={styles.hint}>Commands: /ask setup, /ask prompt, /ask status, /ask clear</RN.Text>
    </RN.ScrollView>
  );
}

function onLoad() {
  unregisterCommand = registerCommand({
    name: "ask",
    displayName: "ask",
    description: "Ask Groq AI a question.",
    displayDescription: "Ask Groq AI a question.",
    applicationId: "-1",
    type: CHAT_INPUT,
    inputType: BUILT_IN_TEXT,
    options: [
      {
        name: "setup",
        displayName: "setup",
        description: "Show setup instructions.",
        displayDescription: "Show setup instructions.",
        type: SUB_COMMAND,
      },
      {
        name: "prompt",
        displayName: "prompt",
        description: "Ask Groq AI something.",
        displayDescription: "Ask Groq AI something.",
        type: SUB_COMMAND,
        options: [
          {
            name: "question",
            displayName: "question",
            description: "What you want to ask.",
            displayDescription: "What you want to ask.",
            type: STRING_OPTION,
            required: true,
          },
        ],
      },
      {
        name: "status",
        displayName: "status",
        description: "Show saved key status.",
        displayDescription: "Show saved key status.",
        type: SUB_COMMAND,
      },
      {
        name: "clear",
        displayName: "clear",
        description: "Clear the saved Groq API key.",
        displayDescription: "Clear the saved Groq API key.",
        type: SUB_COMMAND,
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
  input: {
    backgroundColor: "#111318",
    borderColor: "#343741",
    borderRadius: 8,
    borderWidth: 1,
    color: "#f4f4f5",
    fontSize: 14,
    marginBottom: 10,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  button: {
    alignItems: "center",
    backgroundColor: "#4f9cff",
    borderRadius: 8,
    minHeight: 42,
    justifyContent: "center",
    marginTop: 8,
    paddingHorizontal: 14,
  },
  clearButton: {
    backgroundColor: "#ed4245",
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
