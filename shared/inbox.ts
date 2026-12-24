import { Api, type StorageAdapter } from "./api";
import type { Chat, Message, Person, Session, User } from "./contracts";

interface Reaction {
  chatId: string;
  messageId: string;
  userId: string;
  isLiked: boolean;
}
interface Connection {
  on(name: "connect", handler: () => void): unknown;
  on(name: "disconnect", handler: (reason: string) => void): unknown;
  on(name: "connect_error", handler: (error: Error) => void): unknown;
  on(name: "new-message", handler: (payload: { message: Message }) => void): unknown;
  on(name: "message-like-toggled", handler: (payload: Reaction) => void): unknown;
  disconnect(): unknown;
  removeAllListeners(): unknown;
}
interface State {
  user?: User;
  boot: boolean;
  busy: boolean;
  error: string;
  online: boolean;
  chats: Chat[];
  loading: boolean;
  selected?: Person;
  messages: Message[];
  reading: boolean;
  more: boolean;
  query: string;
  results: Person[];
  searching: boolean;
}
const initial: State = {
  boot: true,
  busy: false,
  error: "",
  online: false,
  chats: [],
  loading: false,
  messages: [],
  reading: false,
  more: false,
  query: "",
  results: [],
  searching: false,
};
export class Inbox {
  private state = initial;
  private listeners = new Set<() => void>();
  private api: Api;
  private socket?: Connection;
  private listVersion = 0;
  private threadVersion = 0;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private page = 1;
  constructor(
    base: string,
    private connect: (url: string, token: string) => Connection,
    storage?: StorageAdapter,
  ) {
    this.api = new Api(base.replace(/\/$/, ""), (s) => this.session(s), storage);
  }
  snapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private set(patch: Partial<State>) {
    this.state = { ...this.state, ...patch };
    for (const f of this.listeners) f();
  }
  clear = () => this.set({ error: "" });
  private fail = (e: unknown) =>
    this.set({ error: e instanceof Error ? e.message : "Please try again." });
  private async run(action: () => Promise<void>) {
    if (this.state.busy) return false;
    this.set({ busy: true, error: "" });
    try {
      await action();
      return true;
    } catch (e) {
      this.fail(e);
      return false;
    } finally {
      this.set({ busy: false });
    }
  }
  private session(session: Session | null) {
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    if (!session || this.state.user?.id !== session.user.id) {
      this.listVersion++;
      this.threadVersion++;
      clearTimeout(this.searchTimer);
      this.set({ ...initial, user: undefined, selected: undefined, boot: false });
      if (!session) return;
    }
    this.set({ user: session.user, boot: false, online: false });
    const socket = this.connect(this.api.base.replace(/\/api$/, ""), session.accessToken);
    this.socket = socket;
    socket.on("connect", () => {
      this.set({ online: true });
      this.sync();
    });
    socket.on("disconnect", (reason) => {
      this.set({ online: false });
      if (String(reason) === "io server disconnect") this.api.refresh().catch(this.fail);
    });
    socket.on("connect_error", (error) => {
      this.set({ online: false });
      if (error.message === "Sign in again.") void this.api.refresh().catch(this.fail);
    });
    socket.on("new-message", ({ message }) => {
      void this.list();
      if (message.chatId === this.state.selected?.id) void this.thread();
    });
    socket.on("message-like-toggled", this.reaction);
    if (!this.state.chats.length) void this.list();
  }
  start = () =>
    this.run(async () => {
      try {
        await this.api.refresh();
      } finally {
        this.set({ boot: false });
      }
    });
  auth = (signup: boolean, fields: Record<string, string>) =>
    this.run(() => this.api.authenticate(signup, fields));
  logout = () =>
    this.run(async () => {
      this.socket?.removeAllListeners();
      this.socket?.disconnect();
      try {
        await this.api.logout();
      } catch (e) {
        await this.api.refresh();
        throw e;
      }
    });
  profile = (name: string, bio: string) =>
    this.run(async () => {
      const { user } = await this.api.call<{ user: User }>("/users/profile", "PUT", { name, bio });
      this.set({ user });
    });
  sync = () => {
    if (this.state.user) {
      void this.list();
      if (this.state.selected) void this.thread();
    }
  };
  private async list() {
    const version = ++this.listVersion;
    this.set({ loading: true });
    try {
      const { chats } = await this.api.call<{ chats: Chat[] }>("/chats");
      if (version === this.listVersion) this.set({ chats });
    } catch (e) {
      if (version === this.listVersion) this.fail(e);
    } finally {
      if (version === this.listVersion) this.set({ loading: false });
    }
  }
  search = (query: string) => {
    clearTimeout(this.searchTimer);
    this.set({ query, results: [], searching: !!query.trim() });
    if (query.trim())
      this.searchTimer = setTimeout(async () => {
        try {
          const { users } = await this.api.call<{ users: Person[] }>(
            `/users/search?q=${encodeURIComponent(query.trim())}`,
          );
          if (query === this.state.query) this.set({ results: users });
        } catch (e) {
          if (query === this.state.query) this.fail(e);
        } finally {
          if (query === this.state.query) this.set({ searching: false });
        }
      }, 300);
  };
  begin = (person: Person) =>
    this.run(async () => {
      const { chat } = await this.api.call<{ chat: { _id: string } }>(
        `/chats/${person.id}`,
        "POST",
      );
      this.select({ id: chat._id, name: person.name });
      void this.list();
    });
  select = (selected?: Person) => {
    this.search("");
    this.page = 1;
    this.threadVersion++;
    this.set({ selected, messages: [], error: "", reading: false, more: false });
    if (selected) void this.thread();
  };
  older = () => this.thread(true);
  private async thread(older = false) {
    const id = this.state.selected?.id;
    if (!id) return;
    const version = ++this.threadVersion;
    this.set({ reading: true });
    try {
      const page = older ? this.page + 1 : 1;
      const { messages } = await this.api.call<{ messages: Message[] }>(
        `/chats/${id}/messages?page=${page}`,
      );
      if (version !== this.threadVersion) return;
      const previous = this.state.messages;
      const combined = older ? [...messages, ...previous] : [...previous, ...messages];
      const unique = Array.from(new Map(combined.map((m) => [m.id, m])).values());
      if (older) this.page = page;
      this.set({
        messages: unique,
        more: older || this.page === 1 ? messages.length === 50 : this.state.more,
      });
      if (
        !older &&
        messages.length &&
        (messages.at(-1)?.senderId !== this.state.user?.id ||
          this.state.chats.some((c) => c.id === id && c.unreadCount))
      ) {
        await this.api.call(`/chats/${id}/read`, "PUT");
        if (version === this.threadVersion) void this.list();
      }
    } catch (e) {
      if (version === this.threadVersion) this.fail(e);
    } finally {
      if (version === this.threadVersion) this.set({ reading: false });
    }
  }
  send = (content: string) =>
    this.run(async () => {
      const id = this.state.selected?.id;
      if (!id || !content.trim()) throw Error("Write a message first.");
      const { message } = await this.api.call<{ message: Message }>(
        `/chats/${id}/messages`,
        "POST",
        { content: content.trim() },
      );
      if (id === this.state.selected?.id && !this.state.messages.some((m) => m.id === message.id))
        this.set({ messages: [...this.state.messages, message] });
      void this.list();
    });
  private reaction = ({ chatId, messageId, userId, isLiked }: Reaction) => {
    if (chatId !== this.state.selected?.id) return;
    this.set({
      messages: this.state.messages.map((message) => {
        if (message.id !== messageId) return message;
        const ids = new Set(message.likedBy);
        if (isLiked) ids.add(userId);
        else ids.delete(userId);
        return { ...message, likedBy: [...ids] };
      }),
    });
  };
  like = (m: Message) =>
    this.run(async () => {
      const userId = this.state.user?.id;
      const { isLiked } = await this.api.call<{ isLiked: boolean }>(
        `/chats/${m.chatId}/messages/${m.id}/like`,
        "PUT",
      );
      if (userId) this.reaction({ chatId: m.chatId, messageId: m.id, userId, isLiked });
    });
  hide = () =>
    this.run(async () => {
      const id = this.state.selected?.id;
      if (!id) return;
      await this.api.call(`/chats/${id}`, "DELETE");
      if (this.state.selected?.id === id) this.select();
      await this.list();
    });
}
