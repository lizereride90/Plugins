import { React, ReactNative as RN } from "@vendetta/metro/common";
import { registerCommand, sendBotMessage } from "@vendetta/commands";
import { storage } from "@vendetta/plugin";
import { showToast } from "@vendetta/ui/toasts";

const MODEL = "llama-3.1-8b-instant";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const CHAT_INPUT = 1;
const BUILT_IN_TEXT = 1;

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
    throw new Error("No Groq API key saved. Open AskAI settings and save your key first.");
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

async function runCommand(_args: unknown, ctx: CommandContext) {
  reply(ctx, "Open the AskAI wrench/settings page to save your key and ask questions. This build avoids broken slash text fields and alert popups on your client.");
}

function Settings() {
  const [savedKey, setSavedKey] = React.useState(maskKey(storage.groqApiKey));
  const [keyInput, setKeyInput] = React.useState("");
  const [prompt, setPrompt] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [busy, setBusy] = React.useState(false);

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

  const runAsk = async () => {
    const nextPrompt = prompt.trim();
    if (!nextPrompt) {
      showToast("Type a question first", 1);
      return;
    }

    setBusy(true);
    setAnswer("Thinking...");

    try {
      const result = await askGroq(nextPrompt);
      setAnswer(result);
    } catch (error) {
      setAnswer(`AskAI error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RN.ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <RN.Text style={styles.title}>AskAI</RN.Text>
      <RN.Text style={styles.body}>
        Save your Groq API key, type a prompt here, then press Ask.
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

      <RN.View style={styles.panel}>
        <RN.Text style={styles.label}>Prompt</RN.Text>
        <RN.TextInput
          multiline={true}
          placeholder="Ask anything..."
          placeholderTextColor="#777d8a"
          style={[styles.input, styles.promptInput]}
          value={prompt}
          onChangeText={setPrompt}
        />
        <RN.TouchableOpacity
          activeOpacity={0.75}
          disabled={busy}
          style={[styles.button, busy && styles.disabledButton]}
          onPress={runAsk}
        >
          {busy ? <RN.ActivityIndicator color="#fff" /> : <RN.Text style={styles.buttonText}>Ask</RN.Text>}
        </RN.TouchableOpacity>
      </RN.View>

      {answer ? (
        <RN.View style={styles.panel}>
          <RN.Text style={styles.label}>Answer</RN.Text>
          <RN.Text selectable={true} style={styles.answer}>{answer}</RN.Text>
        </RN.View>
      ) : null}

      <RN.Text style={styles.hint}>/ask now only shows setup instructions to avoid your client's command validation bug.</RN.Text>
    </RN.ScrollView>
  );
}

function onLoad() {
  unregisterCommand = registerCommand({
    name: "ask",
    displayName: "ask",
    description: "Open AskAI instructions.",
    displayDescription: "Open AskAI instructions.",
    applicationId: "-1",
    type: CHAT_INPUT,
    inputType: BUILT_IN_TEXT,
    options: [],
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
    marginBottom: 12,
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
    paddingVertical: 10,
  },
  promptInput: {
    minHeight: 110,
    textAlignVertical: "top",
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
  disabledButton: {
    opacity: 0.55,
  },
  buttonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  answer: {
    color: "#f4f4f5",
    fontSize: 14,
    lineHeight: 20,
  },
  hint: {
    color: "#8f96a3",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
});
