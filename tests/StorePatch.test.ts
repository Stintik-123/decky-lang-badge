import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  call: vi.fn(),
  fetchNoCors: vi.fn(),
  addPatch: vi.fn(),
  removePatch: vi.fn(),
  russianCommunity: vi.fn(),
  showModal: vi.fn(),
}));

vi.mock("@decky/api", () => ({
  call: mocks.call,
  fetchNoCors: mocks.fetchNoCors,
  routerHook: { addPatch: mocks.addPatch, removePatch: mocks.removePatch },
}));
vi.mock("@decky/ui", () => ({ findModuleExport: () => undefined, showModal: mocks.showModal }));
vi.mock("../src/russianCommunity", () => ({ findTrophyTranslation: mocks.russianCommunity }));

import { initStorePatch } from "../src/patches/StorePatch";
import { SettingsContext } from "../src/hooks/useSettings";

describe("Store debugger connection", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("includes Russian when building trophy-language store tile matching", async () => {
    vi.useFakeTimers();
    let socket: any;
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose = null;
      onmessage = null;
      send = vi.fn();
      close = vi.fn();
      constructor() { socket = this; }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    mocks.fetchNoCors.mockResolvedValue({ json: async () => [{ url: "https://store.steampowered.com/", webSocketDebuggerUrl: "ws://store" }] });
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => { if (route === "/steamweb") openStore = handler; return handler; });
    const original = SettingsContext.value;
    SettingsContext.next({ ...original, targetLanguage: "ru", showOnStore: true, showOnThumbnails: true });
    const cleanup = initStorePatch();
    try {
      openStore?.();
      await vi.advanceTimersByTimeAsync(0);
      socket.onopen({ target: socket });
      await vi.advanceTimersByTimeAsync(300);
      const messages = socket.send.mock.calls.map(([value]: [string]) => JSON.parse(value));
      const tilesExpr = messages.find((message: any) => message.params?.expression?.includes('"languages":["russian"]'))?.params?.expression || "";
      expect(tilesExpr).toContain('"languages":["russian"]');
      expect(tilesExpr).toContain(`"position":${JSON.stringify(original.thumbnailPosition || "top-right")}`);
    } finally { cleanup(); SettingsContext.next(original); }
  });

  it("opens LbkModal instead of redirecting to Kuli when clicking a Store LBK badge", async () => {
    vi.useFakeTimers();
    let socket: any;
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose = null;
      onmessage: ((event: any) => void) | null = null;
      send = vi.fn();
      close = vi.fn();
      constructor() { socket = this; }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    mocks.call.mockImplementation(async (method: string) => {
      if (method === "get_lbk_translations") {
        return {
          available: true,
          installed_any: false,
          translations: [{ id: "1", slug: "game", name: "Game", team: "Team", translation_progress: 100, voice_progress: null, has_voice: false, has_achievements: false, ai: null, installed: false, installed_version: null, deep_link: "lbk://games/game/Team", version: "1.0", status: "released" }],
        };
      }
      return { available: false, games: {} };
    });
    mocks.fetchNoCors.mockImplementation(async (url: string) => {
      if (url.includes("localhost:8080")) {
        return { json: async () => [{ url: "https://store.steampowered.com/app/490110/", webSocketDebuggerUrl: "ws://store" }] };
      }
      if (url.includes("appdetails")) {
        return { json: async () => ({ "490110": { success: true, data: { name: "The Precinct", supported_languages: "English" } } }) };
      }
      return { status: 200, text: async () => "<html><body><h1>The Precinct</h1><p>Спільнота</p></body></html>" };
    });
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => { if (route === "/steamweb") openStore = handler; return handler; });
    const original = SettingsContext.value;
    SettingsContext.next({ ...original, targetLanguage: "uk", showOnStore: true, showOnThumbnails: true, enableLbkIntegration: true });
    const cleanup = initStorePatch();
    try {
      openStore?.();
      await vi.advanceTimersByTimeAsync(0);
      socket.onopen({ target: socket });
      await vi.advanceTimersByTimeAsync(300);
      const messages = socket.send.mock.calls.map(([value]: [string]) => JSON.parse(value));
      const badgeExpr = messages.find((m: any) => m.params?.expression?.includes("ukr-store-badge"))?.params?.expression || "";
      expect(badgeExpr).toContain("__ukrOpenLbkModal");
      expect(badgeExpr).not.toContain("window.open(");

      socket.onmessage({
        target: socket,
        data: JSON.stringify({ method: "Runtime.bindingCalled", params: { name: "__ukrOpenLbkModal", payload: "490110" } }),
      });
      expect(mocks.showModal).toHaveBeenCalledTimes(1);
    } finally { cleanup(); SettingsContext.next(original); }
  });

  it("shows a community badge and source link on a Russian store game page", async () => {
    vi.useFakeTimers();
    let socket: any;
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose = null;
      onmessage = null;
      send = vi.fn();
      close = vi.fn();
      constructor() { socket = this; }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    mocks.fetchNoCors.mockImplementation(async (url: string) => url.includes("localhost:8080")
      ? { json: async () => [{ url: "https://store.steampowered.com/app/123/", webSocketDebuggerUrl: "ws://store" }] }
      : { json: async () => ({ "123": { success: true, data: { name: "Game", supported_languages: "English" } } }) });
    mocks.russianCommunity.mockResolvedValue("https://example.test/translation");
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => { if (route === "/steamweb") openStore = handler; return handler; });
    const original = SettingsContext.value;
    SettingsContext.next({ ...original, targetLanguage: "ru", showOnStore: true, showOnThumbnails: true });
    const cleanup = initStorePatch();
    try {
      openStore?.();
      await vi.advanceTimersByTimeAsync(0);
      socket.onopen({ target: socket });
      await vi.advanceTimersByTimeAsync(300);
      const messages = socket.send.mock.calls.map(([value]: [string]) => JSON.parse(value));
      expect(messages.some((message: any) => message.params?.expression?.includes("https://example.test/translation") && message.params.expression.includes("Сообщество"))).toBe(true);
    } finally { cleanup(); SettingsContext.next(original); }
  });

  it("opens LbkModal instead of redirecting to Kuli when clicking a Store LBK badge", async () => {
    vi.useFakeTimers();
    let socket: any;
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose = null;
      onmessage: ((event: any) => void) | null = null;
      send = vi.fn();
      close = vi.fn();
      constructor() { socket = this; }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    mocks.call.mockImplementation(async (method: string) => {
      if (method === "get_lbk_translations") {
        return {
          available: true,
          installed_any: false,
          translations: [{ id: "1", slug: "game", name: "Game", team: "Team", translation_progress: 100, voice_progress: null, has_voice: false, has_achievements: false, ai: null, installed: false, installed_version: null, deep_link: "lbk://games/game/Team", version: "1.0", status: "released" }],
        };
      }
      return { available: false, games: {} };
    });
    mocks.fetchNoCors.mockImplementation(async (url: string) => {
      if (url.includes("localhost:8080")) {
        return { json: async () => [{ url: "https://store.steampowered.com/app/490110/", webSocketDebuggerUrl: "ws://store" }] };
      }
      if (url.includes("appdetails")) {
        return { json: async () => ({ "490110": { success: true, data: { name: "The Precinct", supported_languages: "English" } } }) };
      }
      return { status: 200, text: async () => "<html><body><h1>The Precinct</h1><p>Спільнота</p></body></html>" };
    });
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => { if (route === "/steamweb") openStore = handler; return handler; });
    const original = SettingsContext.value;
    SettingsContext.next({ ...original, targetLanguage: "uk", showOnStore: true, showOnThumbnails: true, enableLbkIntegration: true });
    const cleanup = initStorePatch();
    try {
      openStore?.();
      await vi.advanceTimersByTimeAsync(0);
      socket.onopen({ target: socket });
      await vi.advanceTimersByTimeAsync(300);
      const messages = socket.send.mock.calls.map(([value]: [string]) => JSON.parse(value));
      const badgeExpr = messages.find((m: any) => m.params?.expression?.includes("ukr-store-badge"))?.params?.expression || "";
      expect(badgeExpr).toContain("__ukrOpenLbkModal");
      expect(badgeExpr).not.toContain("window.open(");

      socket.onmessage({
        target: socket,
        data: JSON.stringify({ method: "Runtime.bindingCalled", params: { name: "__ukrOpenLbkModal", payload: "490110" } }),
      });
      expect(mocks.showModal).toHaveBeenCalledTimes(1);
    } finally { cleanup(); SettingsContext.next(original); }
  });

  it("keeps the new connection when the previous socket closes late", async () => {
    vi.useFakeTimers();
    const sockets: FakeSocket[] = [];
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose: ((event: any) => void) | null = null;
      onmessage: ((event: any) => void) | null = null;
      send = vi.fn();
      close = vi.fn();
      constructor(public url: string) { sockets.push(this); }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    let debuggerUrl = "ws://first";
    mocks.fetchNoCors.mockImplementation(async () => ({
      json: async () => [{ url: "https://store.steampowered.com/", webSocketDebuggerUrl: debuggerUrl }],
    }));
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => {
      if (route === "/steamweb") openStore = handler;
      return handler;
    });

    const cleanup = initStorePatch();
    openStore?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets).toHaveLength(1);
    sockets[0].onopen?.({ target: sockets[0] });
    debuggerUrl = "ws://second";
    await vi.advanceTimersByTimeAsync(1500);
    expect(sockets).toHaveLength(2);
    sockets[1].onopen?.({ target: sockets[1] });
    sockets[0].onclose?.({ target: sockets[0] });
    await vi.advanceTimersByTimeAsync(1500);
    expect(sockets).toHaveLength(2);
    expect(sockets[1].close).not.toHaveBeenCalled();
    cleanup();
  });

  it("does not inject a stale result after the store setting is disabled", async () => {
    vi.useFakeTimers();
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose: ((event: any) => void) | null = null;
      onmessage: ((event: any) => void) | null = null;
      send = vi.fn();
      close = vi.fn();
      constructor(public url: string) { socket = this; }
    }
    let socket: FakeSocket;
    let resolveDetails: (value: any) => void = () => {};
    const details = new Promise((resolve) => { resolveDetails = resolve; });
    vi.stubGlobal("WebSocket", FakeSocket);
    mocks.fetchNoCors.mockImplementation((url: string) => url.includes("localhost:8080")
      ? Promise.resolve({ json: async () => [{ url: "https://store.steampowered.com/app/42/", webSocketDebuggerUrl: "ws://store" }] })
      : details);
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => {
      if (route === "/steamweb") openStore = handler;
      return handler;
    });
    const original = SettingsContext.value;
    SettingsContext.next({ ...original, targetLanguage: "en", showOnStore: true });
    const cleanup = initStorePatch();
    openStore?.();
    await vi.advanceTimersByTimeAsync(0);
    socket!.onopen?.({ target: socket });
    await vi.advanceTimersByTimeAsync(300);
    SettingsContext.next({ ...SettingsContext.value, showOnStore: false });
    socket!.send.mockClear();
    resolveDetails({ json: async () => ({ "42": { success: true, data: { name: "Game", supported_languages: "English" } } }) });
    await vi.advanceTimersByTimeAsync(0);
    expect(socket!.send).not.toHaveBeenCalled();
    cleanup();
    SettingsContext.next(original);
  });

  it("clears the old store badge immediately when navigating to another app", async () => {
    vi.useFakeTimers();
    let socket: any;
    class FakeSocket {
      static OPEN = 1;
      readyState = 1;
      onopen: ((event: any) => void) | null = null;
      onclose = null;
      onmessage = null;
      send = vi.fn();
      close = vi.fn();
      constructor() { socket = this; }
    }
    vi.stubGlobal("WebSocket", FakeSocket);
    let currentUrl = "https://store.steampowered.com/app/490110/";
    mocks.fetchNoCors.mockImplementation(async (url: string) => {
      if (url.includes("localhost:8080")) {
        return { json: async () => [{ url: currentUrl, webSocketDebuggerUrl: "ws://store" }] };
      }
      return new Promise(() => {});
    });
    let openStore: (() => void) | undefined;
    mocks.addPatch.mockImplementation((route: string, handler: () => void) => {
      if (route === "/steamweb") openStore = handler;
      return handler;
    });
    const original = SettingsContext.value;
    SettingsContext.next({ ...original, targetLanguage: "en", showOnStore: true });
    const cleanup = initStorePatch();
    try {
      openStore?.();
      await vi.advanceTimersByTimeAsync(0);
      socket.onopen({ target: socket });
      await vi.advanceTimersByTimeAsync(300);
      socket.send.mockClear();

      currentUrl = "https://store.steampowered.com/app/367520/";
      await vi.advanceTimersByTimeAsync(2000);
      const sent = socket.send.mock.calls.map(([value]: [string]) => JSON.parse(value));
      expect(sent.some((msg: any) => String(msg.params?.expression).includes("getElementById('ukr-store-badge')"))).toBe(true);
    } finally {
      cleanup();
      SettingsContext.next(original);
    }
  });
});
