import { React, ReactNative as RN } from "@vendetta/metro/common";
import { findByProps } from "@vendetta/metro";
import { showToast } from "@vendetta/ui/toasts";

type Guild = {
  id: string;
  name: string;
  ownerId?: string;
};

const GuildStore = findByProps("getGuilds", "getGuild");
const UserStore = findByProps("getCurrentUser", "getUser");

const colors = {
  background: "#121214",
  surface: "#1d1d21",
  selected: "#263447",
  border: "#33333a",
  text: "#f4f4f5",
  muted: "#a6a6b0",
  accent: "#4f9cff",
  danger: "#ed4245",
};

function getGuilds() {
  const guilds = Object.values(GuildStore.getGuilds?.() ?? {}) as Guild[];
  return guilds.sort((a, b) => a.name.localeCompare(b.name));
}

async function leaveGuild(guildId: string) {
  const guildActions = findByProps("leaveGuild");

  if (typeof guildActions?.leaveGuild === "function") {
    return guildActions.leaveGuild(guildId);
  }

  const rest = findByProps("del", "get", "post");
  if (typeof rest?.del !== "function") {
    throw new Error("Could not find Discord's leave guild action.");
  }

  return rest.del({
    url: `/users/@me/guilds/${guildId}`,
    oldFormErrors: true,
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function askBeforeLeaving(count: number) {
  return new Promise<boolean>((resolve) => {
    RN.Alert.alert(
      "Leave selected servers?",
      `This will leave ${count} server${count === 1 ? "" : "s"}.`,
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
        { text: "Leave", style: "destructive", onPress: () => resolve(true) },
      ]
    );
  });
}

function GuildRow({
  guild,
  disabled,
  selected,
  onPress,
}: {
  guild: Guild;
  disabled: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <RN.TouchableOpacity
      activeOpacity={0.75}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.row,
        selected && styles.rowSelected,
        disabled && styles.rowDisabled,
      ]}
    >
      <RN.View style={[styles.checkbox, selected && styles.checkboxSelected]} />
      <RN.View style={styles.rowText}>
        <RN.Text numberOfLines={1} style={styles.guildName}>
          {guild.name}
        </RN.Text>
        <RN.Text numberOfLines={1} style={styles.guildMeta}>
          {disabled ? "Owned server. Transfer ownership first." : guild.id}
        </RN.Text>
      </RN.View>
    </RN.TouchableOpacity>
  );
}

function Settings() {
  const currentUser = UserStore.getCurrentUser?.();
  const [selected, setSelected] = React.useState<Record<string, boolean>>({});
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState("");

  const guilds = getGuilds();
  const selectedIds = Object.keys(selected).filter((id) => selected[id]);

  const toggleGuild = (id: string) => {
    setSelected((old) => ({ ...old, [id]: !old[id] }));
  };

  const selectAllLeaveable = () => {
    const next: Record<string, boolean> = {};
    for (const guild of guilds) {
      if (guild.ownerId !== currentUser?.id) next[guild.id] = true;
    }
    setSelected(next);
  };

  const leaveSelected = async () => {
    if (busy || selectedIds.length === 0) return;
    if (!(await askBeforeLeaving(selectedIds.length))) return;

    setBusy(true);
    setStatus("");

    const failed: string[] = [];
    for (const guildId of selectedIds) {
      try {
        await leaveGuild(guildId);
        setSelected((old) => ({ ...old, [guildId]: false }));
        await sleep(850);
      } catch {
        const guild = GuildStore.getGuild?.(guildId);
        failed.push(guild?.name ?? guildId);
      }
    }

    setBusy(false);

    if (failed.length > 0) {
      setStatus(`Failed to leave: ${failed.join(", ")}`);
      showToast(`Failed to leave ${failed.length} server(s)`, 1);
      return;
    }

    setStatus("Done. Discord may need a moment to refresh.");
    showToast("Left selected servers", 2);
  };

  return (
    <RN.ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <RN.View style={styles.header}>
        <RN.View style={styles.headerText}>
          <RN.Text style={styles.title}>BulkGuildleaver</RN.Text>
          <RN.Text style={styles.subtitle}>
            {guilds.length} servers loaded, {selectedIds.length} selected
          </RN.Text>
        </RN.View>
        <RN.TouchableOpacity
          activeOpacity={0.75}
          disabled={busy || selectedIds.length === 0}
          onPress={leaveSelected}
          style={[
            styles.leaveButton,
            (busy || selectedIds.length === 0) && styles.disabledButton,
          ]}
        >
          {busy ? (
            <RN.ActivityIndicator color="#fff" />
          ) : (
            <RN.Text style={styles.leaveText}>Leave</RN.Text>
          )}
        </RN.TouchableOpacity>
      </RN.View>

      {status ? <RN.Text style={styles.status}>{status}</RN.Text> : null}

      <RN.View style={styles.actions}>
        <RN.TouchableOpacity
          activeOpacity={0.75}
          disabled={busy}
          onPress={selectAllLeaveable}
          style={[styles.actionButton, styles.actionButtonLeft]}
        >
          <RN.Text style={styles.actionText}>Select all leaveable</RN.Text>
        </RN.TouchableOpacity>
        <RN.TouchableOpacity
          activeOpacity={0.75}
          disabled={busy}
          onPress={() => setSelected({})}
          style={styles.actionButton}
        >
          <RN.Text style={styles.actionText}>Clear</RN.Text>
        </RN.TouchableOpacity>
      </RN.View>

      {guilds.map((guild) => {
        const owned = guild.ownerId === currentUser?.id;
        return (
          <GuildRow
            key={guild.id}
            guild={guild}
            disabled={busy || owned}
            selected={!!selected[guild.id]}
            onPress={() => toggleGuild(guild.id)}
          />
        );
      })}
    </RN.ScrollView>
  );
}

function onLoad() {}
function onUnload() {}

export default {
  onLoad,
  onUnload,
  settings: Settings,
};

const styles = RN.StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  headerText: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 3,
  },
  leaveButton: {
    alignItems: "center",
    backgroundColor: colors.danger,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 42,
    minWidth: 84,
    paddingHorizontal: 16,
  },
  disabledButton: {
    opacity: 0.45,
  },
  leaveText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  status: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  actions: {
    flexDirection: "row",
    marginBottom: 10,
  },
  actionButton: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionButtonLeft: {
    marginRight: 8,
  },
  actionText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "600",
  },
  row: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: 10,
    minHeight: 60,
    paddingHorizontal: 12,
  },
  rowSelected: {
    backgroundColor: colors.selected,
    borderColor: colors.accent,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  checkbox: {
    borderColor: colors.border,
    borderRadius: 7,
    borderWidth: 1,
    height: 24,
    marginRight: 12,
    width: 24,
  },
  checkboxSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  rowText: {
    flex: 1,
  },
  guildName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  guildMeta: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 3,
  },
});
