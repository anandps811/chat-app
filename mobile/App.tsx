import { useState, useEffect } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  Pressable,
  FlatList,
  TextInput,
  AppState,
  BackHandler,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Auth, Profile } from "./Account";
import { Action, s } from "./ui";
import { inbox, useInbox, configured } from "./store";
import type { Person, Chat, User } from "../shared/contracts";

function Conversations({ edit }: { edit: () => void }) {
  const { query, results, chats, loading, busy, searching, online } = useInbox();
  const finding = !!query.trim();
  return (
    <>
      <View style={s.row}>
        <Text style={[s.title, { flex: 1 }]}>Messages</Text>
        <Action label="Profile" press={edit} />
      </View>
      <View style={s.pad}>
        <TextInput
          style={s.input}
          placeholderTextColor="#506962"
          placeholder="Find people to message"
          accessibilityLabel="Find people"
          maxLength={100}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          value={query}
          onChangeText={inbox.search}
        />
        {!online && <Text style={s.muted}>Reconnecting…</Text>}
      </View>
      <FlatList<Person | Chat>
        keyboardShouldPersistTaps="handled"
        data={finding ? results : chats}
        refreshing={loading}
        onRefresh={inbox.sync}
        ListEmptyComponent={
          loading || searching ? (
            <ActivityIndicator />
          ) : (
            <Text style={[s.pad, s.muted]}>
              {finding
                ? "No matches. Try a name or full email."
                : "Search for someone to start your first chat."}
            </Text>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            style={s.item}
            disabled={busy}
            onPress={() => (finding ? inbox.begin(item) : inbox.select(item))}
          >
            <Text style={s.bold}>{item.name}</Text>
            {"lastMessage" in item && (
              <Text numberOfLines={1} style={s.muted}>
                {item.unreadCount ? `${item.unreadCount} unread · ` : ""}
                {item.lastMessage || "Start chatting"}
              </Text>
            )}
          </Pressable>
        )}
      />
    </>
  );
}
function Thread({ peer, user }: { peer: Person; user: User }) {
  const { messages, more, reading, busy } = useInbox();
  const [draft, write] = useState("");
  return (
    <>
      <View style={s.row}>
        <Action label="Back" press={() => inbox.select()} />
        <Text style={[s.bold, { flex: 1 }]} numberOfLines={1}>
          {peer.name}
        </Text>
        <Action
          label="Hide"
          disabled={busy}
          press={() =>
            Alert.alert("Hide this chat?", "It returns when someone sends a message.", [
              { text: "Cancel" },
              {
                text: "Hide",
                onPress: () => {
                  void inbox.hide();
                },
              },
            ])
          }
        />
      </View>
      <FlatList
        inverted={messages.length > 0}
        style={{ backgroundColor: "#f2f6ef" }}
        contentContainerStyle={{ padding: 14 }}
        data={[...messages].reverse()}
        ListEmptyComponent={
          reading ? <ActivityIndicator /> : <Text style={s.muted}>Say hello to {peer.name}.</Text>
        }
        ListFooterComponent={
          more ? (
            <Action label="Load earlier messages" press={inbox.older} disabled={reading} />
          ) : undefined
        }
        renderItem={({ item }) => {
          const mine = item.senderId === user.id,
            liked = item.likedBy.includes(user.id);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={liked ? "Unlike this message" : "Like this message"}
              style={[s.bubble, mine && s.mine]}
              onPress={() => inbox.like(item)}
              disabled={busy}
            >
              <Text style={[s.text, mine && { color: "white" }]}>
                {item.content || "Attachment"}
              </Text>
              <Text style={[s.muted, mine && { color: "#dbe6df" }]}>
                {new Date(item.timestamp).toLocaleString()} {liked ? "♥" : "♡"}{" "}
                {item.likedBy.length || ""}
              </Text>
            </Pressable>
          );
        }}
      />
      <View style={s.row}>
        <TextInput
          style={[s.input, { flex: 1, maxHeight: 140 }]}
          accessibilityLabel="Message"
          placeholder="Write a message…"
          placeholderTextColor="#506962"
          multiline
          editable={!busy}
          value={draft}
          onChangeText={write}
          maxLength={5000}
        />
        <Action
          label="Send"
          primary
          disabled={!draft.trim() || busy}
          press={async () => {
            if (await inbox.send(draft)) write("");
          }}
        />
      </View>
    </>
  );
}
function Home({ user }: { user: User }) {
  const { selected } = useInbox();
  const [profile, edit] = useState(false);
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (profile) edit(false);
      else if (selected) inbox.select();
      else return false;
      return true;
    });
    return () => back.remove();
  }, [profile, selected]);
  if (profile) return <Profile user={user} close={() => edit(false)} />;
  return selected ? (
    <Thread key={selected.id} peer={selected} user={user} />
  ) : (
    <Conversations edit={() => edit(true)} />
  );
}
export default function App() {
  const { error, boot, user } = useInbox();
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") inbox.sync();
    });
    return () => listener.remove();
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={s.fill}>
        <KeyboardAvoidingView
          style={s.fill}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {error && (
            <View style={s.error}>
              <Text accessibilityRole="alert">{error}</Text>
              <View style={s.row}>
                <Action
                  label="Retry connection"
                  press={() => {
                    inbox.clear();
                    if (user) inbox.sync();
                    else void inbox.start();
                  }}
                />
                <Action label="Dismiss" press={inbox.clear} />
              </View>
            </View>
          )}
          {!configured ? (
            <Text style={s.pad}>
              Configure EXPO_PUBLIC_API_BASE_URL with an HTTPS API endpoint ending in /api.
            </Text>
          ) : boot ? (
            <ActivityIndicator />
          ) : user ? (
            <Home user={user} />
          ) : (
            <Auth />
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
