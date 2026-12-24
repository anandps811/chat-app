import { useState, useSyncExternalStore, useRef, useEffect, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Heart,
  LogOut,
  MessageCircle,
  Search,
  Archive,
  X,
  MessagesSquare,
  UserRound,
  RefreshCw,
} from "lucide-react";
import { io } from "socket.io-client";
import { Inbox } from "../shared/inbox";
import type { User, Person } from "../shared/contracts";

const inbox = new Inbox(
  import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV ? `http://${location.hostname}:3001/api` : `${location.origin}/api`),
  (url, token) => io(url, { auth: { token } }),
);
const useInbox = () => useSyncExternalStore(inbox.subscribe, inbox.snapshot);
void inbox.start();
window.addEventListener("online", inbox.sync);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) inbox.sync();
});

function Brand() {
  return (
    <strong className="brand">
      <MessagesSquare aria-hidden />
      Chatly
    </strong>
  );
}
function Avatar({ name }: { name: string }) {
  return (
    <span className="avatar" aria-hidden>
      {Array.from(name)[0]?.toUpperCase()}
    </span>
  );
}
function Feedback() {
  const { error, user } = useInbox();
  return error ? (
    <div role="alert">
      {error}
      <button
        type="button"
        aria-label="Retry connection"
        onClick={() => {
          inbox.clear();
          if (user) inbox.sync();
          else void inbox.start();
        }}
      >
        <RefreshCw />
      </button>
      <button type="button" aria-label="Dismiss" onClick={inbox.clear}>
        <X />
      </button>
    </div>
  ) : null;
}
function Auth() {
  const { busy } = useInbox();
  const [signup, toggle] = useState(false);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    void inbox.auth(signup, fields);
  }
  return (
    <main className="auth">
      <section className="poster">
        <Brand />
        <div className="art" aria-hidden>
          <div className="bubble">
            <i />
            <i />
            <i />
          </div>
          <div className="reply">
            <Heart fill="currentColor" />
          </div>
        </div>
        <h1>
          Stay close.
          <br />
          <em>Say hello.</em>
        </h1>
      </section>
      <section className="entry">
        <form key={String(signup)} onSubmit={submit}>
          <h2>{signup ? "Create your account" : "Welcome back"}</h2>
          <p>{signup ? "Start a conversation on Chatly." : "Sign in to your conversations."}</p>
          {signup && (
            <>
              <label>
                Name
                <input name="name" autoComplete="name" required minLength={2} maxLength={100} />
              </label>
              <label>
                Phone number
                <input
                  name="mobileNumber"
                  type="tel"
                  autoComplete="tel-national"
                  placeholder="10 digits"
                  pattern="[0-9]{10}"
                  required
                />
              </label>
            </>
          )}
          <label>
            {signup ? "Email" : "Email or phone number"}
            <input
              type={signup ? "email" : "text"}
              name={signup ? "email" : "emailOrPhone"}
              autoComplete={signup ? "email" : "username"}
              required
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={signup ? 8 : 1}
            />
          </label>
          {signup && (
            <small>
              Use 8 or more characters with uppercase and lowercase letters, a number and a symbol.
            </small>
          )}
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
            <ArrowRight />
          </button>
          <button
            className="link"
            type="button"
            disabled={busy}
            onClick={() => {
              inbox.clear();
              toggle(!signup);
            }}
          >
            {signup ? "Already registered? Sign in" : "New to Chatly? Create an account"}
          </button>
          <Feedback />
        </form>
      </section>
    </main>
  );
}
function Profile({ user, close }: { user: User; close: () => void }) {
  const { busy } = useInbox();
  return (
    <form
      className="profile"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (await inbox.profile(String(data.get("name")), String(data.get("bio")))) close();
      }}
    >
      <header>
        <h2>Profile</h2>
        <button type="button" onClick={close} aria-label="Close profile">
          <X />
        </button>
      </header>
      <p>{user.email}</p>
      <label>
        Name
        <input name="name" defaultValue={user.name} minLength={2} maxLength={100} required />
      </label>
      <label>
        About me
        <textarea name="bio" maxLength={500} defaultValue={user.bio} />
      </label>
      <button type="submit" className="primary" disabled={busy}>
        Save changes
      </button>
    </form>
  );
}
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function Sidebar({ user }: { user: User }) {
  const { query, results, chats, searching, selected, online, busy, loading } = useInbox();
  const [profile, setProfile] = useState(false);
  const searchingPeople = !!query.trim();
  return (
    <aside>
      <header>
        <Brand />
        <button
          type="button"
          aria-label="Edit profile"
          title="Edit profile"
          onClick={() => setProfile(!profile)}
        >
          <UserRound />
        </button>
        <button
          type="button"
          aria-label="Sign out"
          title="Sign out"
          disabled={busy}
          onClick={inbox.logout}
        >
          <LogOut />
        </button>
      </header>
      {profile ? (
        <Profile user={user} close={() => setProfile(false)} />
      ) : (
        <>
          <div className="inboxTitle">
            <h2>Messages</h2>
            <div className="search">
              <Search />
              <input
                aria-label="Find people"
                type="search"
                placeholder="Find people to message"
                maxLength={100}
                value={query}
                onChange={(e) => inbox.search(e.target.value)}
              />
            </div>
          </div>
          <nav aria-label="Conversations">
            {searchingPeople ? (
              searching ? (
                <p>Searching…</p>
              ) : results.length ? (
                results.map((person) => (
                  <button
                    type="button"
                    className="row"
                    disabled={busy}
                    key={person.id}
                    onClick={() => inbox.begin(person)}
                  >
                    <Avatar name={person.name} />
                    <b>{person.name}</b>
                    <ArrowRight />
                  </button>
                ))
              ) : (
                <p>No matches. Try a name or full email.</p>
              )
            ) : chats.length ? (
              chats.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  className="row"
                  aria-current={selected?.id === c.id}
                  onClick={() => inbox.select(c)}
                >
                  <Avatar name={c.name} />
                  <span className="summary">
                    <b>{c.name}</b>
                    <small>{c.lastMessage || "Start chatting"}</small>
                  </span>
                  <span>
                    <small>
                      {new Date(c.timestamp).toDateString() === new Date().toDateString()
                        ? time(c.timestamp)
                        : new Date(c.timestamp).toLocaleDateString()}
                    </small>
                    {c.unreadCount > 0 && <strong className="badge">{c.unreadCount}</strong>}
                  </span>
                </button>
              ))
            ) : (
              <p>
                {loading
                  ? "Loading conversations…"
                  : "Search for someone above to start your first chat."}
              </p>
            )}
          </nav>
        </>
      )}
      <footer>
        <Avatar name={user.name} />
        <span className="summary">
          <b>{user.name}</b>
          <small role="status">{online ? "Connected" : "Reconnecting…"}</small>
        </span>
      </footer>
    </aside>
  );
}
function Thread({ peer, user }: { peer: Person; user: User }) {
  const { reading, more, messages, busy } = useInbox();
  const [draft, write] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const latest = messages.at(-1)?.id;
  useEffect(() => {
    const node = scroller.current;
    if (node && latest) node.scrollTop = node.scrollHeight;
  }, [latest]);
  async function send() {
    if (!draft.trim() || busy) return;
    if (await inbox.send(draft)) write("");
    input.current?.focus();
  }
  return (
    <section className="thread" aria-label={`Conversation with ${peer.name}`}>
      <header>
        <button type="button" aria-label="All messages" onClick={() => inbox.select()}>
          <ArrowLeft />
        </button>
        <Avatar name={peer.name} />
        <b>{peer.name}</b>
        <button
          type="button"
          title="Hide conversation"
          aria-label="Hide conversation"
          disabled={busy}
          onClick={() => {
            if (confirm("Hide this conversation until the next message?")) void inbox.hide();
          }}
        >
          <Archive />
        </button>
      </header>
      <div className="history" ref={scroller}>
        {more && (
          <button
            type="button"
            className="link"
            disabled={reading}
            onClick={async () => {
              const node = scroller.current;
              if (!node) return;
              const h = node.scrollHeight;
              await inbox.older();
              requestAnimationFrame(() => {
                node.scrollTop += node.scrollHeight - h;
              });
            }}
          >
            Load earlier messages
          </button>
        )}
        {!messages.length && <p>{reading ? "Loading messages…" : `Say hello to ${peer.name}.`}</p>}
        {messages.map((m, i) => {
          const mine = m.senderId === user.id,
            liked = m.likedBy.includes(user.id),
            day = new Date(m.timestamp).toDateString();
          return (
            <div key={m.id}>
              {(!i || new Date(messages[i - 1].timestamp).toDateString() !== day) && (
                <small className="day">{day}</small>
              )}
              <article className={mine ? "mine" : ""}>
                <div className="message">
                  {m.content || "Attachment"}
                  <time dateTime={m.timestamp}>{time(m.timestamp)}</time>
                </div>
                <button
                  type="button"
                  aria-label={liked ? "Unlike message" : "Like message"}
                  disabled={busy}
                  aria-pressed={liked}
                  onClick={() => inbox.like(m)}
                >
                  <Heart fill={liked ? "currentColor" : "none"} />
                  {m.likedBy.length || ""}
                </button>
              </article>
            </div>
          );
        })}
      </div>
      <form
        className="compose"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          ref={input}
          rows={1}
          aria-label="Message"
          placeholder="Write a message…"
          maxLength={5000}
          value={draft}
          readOnly={busy}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button
          type="submit"
          aria-label="Send message"
          className="send"
          disabled={!draft.trim() || busy}
        >
          <ArrowUp />
        </button>
      </form>
    </section>
  );
}
export default function App() {
  const { user, selected, boot } = useInbox();
  if (boot) return <p role="status">Opening Chatly…</p>;
  if (!user) return <Auth />;
  return (
    <main className={`workspace ${selected ? "active" : ""}`}>
      <Sidebar user={user} />
      {selected ? (
        <Thread key={selected.id} user={user} peer={selected} />
      ) : (
        <section className="empty">
          <MessageCircle />
          <h2>Your conversations</h2>
          <p>Choose a chat or search for someone to message.</p>
        </section>
      )}
      <Feedback />
    </main>
  );
}
