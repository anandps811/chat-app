import type { Session } from "./contracts";
export interface StorageAdapter {
  read(): Promise<string | null>;
  write(value: string | null): Promise<void>;
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export class Api {
  private access = "";
  private account?: string;
  private refreshing?: Promise<void>;
  constructor(
    readonly base: string,
    private session: (value: Session | null) => void,
    private storage?: StorageAdapter,
  ) {}
  private async request<T>(path: string, method: string, body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(this.base + path, {
        method,
        credentials: this.storage ? "omit" : "include",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(this.storage ? { "X-Client": "native" } : {}),
          ...(this.access ? { Authorization: `Bearer ${this.access}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (response.status === 204) return undefined as T;
      const data = await response.json();
      if (!response.ok)
        throw new ApiError(
          response.status,
          data.details?.[0]?.message || data.message || "Request failed.",
        );
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new Error("Could not reach Chatly. Check your connection and try again.");
    } finally {
      clearTimeout(timer);
    }
  }
  private async apply(value: Session | null) {
    await this.storage?.write(value?.refreshToken ?? null);
    this.account = value?.user.id;
    this.access = value?.accessToken ?? "";
    this.session(value);
  }
  async authenticate(signup: boolean, fields: Record<string, string>) {
    await this.apply(
      await this.request<Session>(signup ? "/auth/signup" : "/auth/login", "POST", fields),
    );
  }
  refresh() {
    if (!this.refreshing)
      this.refreshing = (
        !this.storage && typeof navigator !== "undefined" && navigator.locks
          ? navigator.locks.request("chatly-session", () => this.rotate())
          : this.rotate()
      ).finally(() => {
        this.refreshing = undefined;
      });
    return this.refreshing;
  }
  private async rotate() {
    const refreshToken = await this.storage?.read();
    if (this.storage && !refreshToken) return this.apply(null);
    try {
      await this.apply(
        await this.request<Session | null>(
          this.storage ? "/auth/refresh" : "/auth/restore",
          "POST",
          { refreshToken },
        ),
      );
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return this.apply(null);
      throw e;
    }
  }
  async logout() {
    await this.refreshing;
    try {
      await this.request("/auth/logout", "POST", { refreshToken: await this.storage?.read() });
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) throw e;
    }
    await this.apply(null);
  }
  async call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const token = this.access,
      account = this.account;
    try {
      return await this.request<T>(path, method, body);
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401) || !token) throw e;
      if (token === this.access) await this.refresh();
      if (!this.access || this.account !== account) throw e;
      return this.request<T>(path, method, body);
    }
  }
}
