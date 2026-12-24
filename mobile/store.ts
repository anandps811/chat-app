import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { useSyncExternalStore } from "react";
import { io } from "socket.io-client";
import { Inbox } from "../shared/inbox";

const base =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (__DEV__ ? `http://${Platform.OS === "android" ? "10.0.2.2" : "localhost"}:3001/api` : "");
const key = "chatly.refresh";
export const configured = base.endsWith("/api") && (__DEV__ || base.startsWith("https://"));
export const inbox = new Inbox(
  base,
  (url, token) => io(url, { auth: { token }, transports: ["websocket"] }),
  {
    read: () => SecureStore.getItemAsync(key),
    write: (value) =>
      value
        ? SecureStore.setItemAsync(key, value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          })
        : SecureStore.deleteItemAsync(key),
  },
);
export const useInbox = () => useSyncExternalStore(inbox.subscribe, inbox.snapshot);
if (configured) void inbox.start();
