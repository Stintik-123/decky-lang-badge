import { afterEach, describe, expect, it, vi } from "vitest";
import { installStoreTiles } from "../src/patches/StoreTiles";

describe("Store tiles", () => {
  afterEach(() => {
    (window as any).__localizationTilesCleanup?.();
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("deduplicates visible game requests and removes badges when disabled", async () => {
    vi.useFakeTimers();
    let observer: FakeIntersectionObserver;
    class FakeIntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) { observer = this; }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      show(target: Element) { this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as any); }
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ "42": { success: true, data: { supported_languages: "English<strong>*</strong>, Ukrainian" } } }),
    });
    vi.stubGlobal("fetch", fetchMock);
    document.body.innerHTML = '<a href="https://store.steampowered.com/app/42/"><img></a><a href="https://store.steampowered.com/app/42/"><img></a>';
    installStoreTiles({ flag: "🇺🇦", languages: ["ukrainian"], position: "top-left", catalog: {}, cached: {}, labels: { official: "Official", community: "Community", installed: "Installed" } });
    const tiles = document.querySelectorAll("a");
    observer!.show(tiles[0]);
    observer!.show(tiles[1]);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll(".decky-localization-tile-badge")).toHaveLength(2);
    expect(tiles[0].textContent).toContain("🇺🇦");
    (window as any).__localizationTilesCleanup();
    expect(document.querySelectorAll(".decky-localization-tile-badge")).toHaveLength(0);
    expect(observer!.disconnect).toHaveBeenCalled();
  });

  it("uses cached community and installed LBK statuses without fetching", () => {
    let observer: FakeIntersectionObserver;
    class FakeIntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) { observer = this; }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      show(target: Element) { this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as any); }
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    document.body.innerHTML = '<a href="https://store.steampowered.com/app/42/"><img></a><a href="https://store.steampowered.com/app/43/"><img></a>';
    installStoreTiles({
      flag: "🇺🇦", languages: ["ukrainian"], position: "top-left",
      catalog: { "43": { installed: true, has_update: false } },
      cached: { "42": "COMMUNITY" },
      labels: { official: "Official", community: "Community", installed: "Installed" },
    });
    const tiles = document.querySelectorAll("a");
    observer!.show(tiles[0]);
    observer!.show(tiles[1]);
    expect(tiles[0].textContent).toBe("🇺🇦");
    expect(tiles[1].textContent).toBe("🇺🇦 ✓");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("aborts in-flight requests and ignores their late results on cleanup", async () => {
    let observer: FakeIntersectionObserver;
    class FakeIntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) { observer = this; }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      show(target: Element) { this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as any); }
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    let resolveFetch: (value: any) => void = () => {};
    const fetchMock = vi.fn().mockImplementation(() => new Promise((resolve) => { resolveFetch = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    document.body.innerHTML = '<a href="https://store.steampowered.com/app/42/"><img></a>';
    installStoreTiles({ flag: "🇺🇦", languages: ["ukrainian"], position: "top-left", catalog: {}, cached: {}, labels: { official: "Official", community: "Community", installed: "Installed" } });
    observer!.show(document.querySelector("a")!);
    const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
    (window as any).__localizationTilesCleanup();
    expect(signal.aborted).toBe(true);
    resolveFetch({ ok: true, json: async () => ({ "42": { success: true, data: { supported_languages: "Ukrainian" } } }) });
    await Promise.resolve();
    await Promise.resolve();
    expect(document.querySelector(".decky-localization-tile-badge")).toBeNull();
  });

  it("backs off for 60s on HTTP 429 and retries without duplicating requests", async () => {
    vi.useFakeTimers();
    let observer: FakeIntersectionObserver;
    class FakeIntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) { observer = this; }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      show(target: Element) { this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as any); }
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 429 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ "42": { success: true, data: { supported_languages: "English, Polish" } } }),
      });
    vi.stubGlobal("fetch", fetchMock);
    document.body.innerHTML = '<a href="https://store.steampowered.com/app/42/"><img></a>';
    installStoreTiles({ flag: "🇵🇱", languages: ["polish"], position: "bottom-right", catalog: {}, cached: {}, labels: { official: "Oficjalna", community: "Społeczność", installed: "Installed" } });
    const tile = document.querySelector("a")!;
    observer!.show(tile);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".decky-localization-tile-badge")).toBeNull();

    // Still backed off at 30s
    observer!.show(tile);
    await vi.advanceTimersByTimeAsync(30000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Retries at 60s and applies badge at bottom-right
    await vi.advanceTimersByTimeAsync(30000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const badge = document.querySelector(".decky-localization-tile-badge") as HTMLElement;
    expect(badge?.textContent).toBe("🇵🇱");
    expect(badge?.style.bottom).toBe("6px");
    expect(badge?.style.right).toBe("6px");
  });

  it("skips tiny icon links and keeps LBK badge when offline", async () => {
    vi.useFakeTimers();
    let observer: FakeIntersectionObserver;
    class FakeIntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) { observer = this; }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      show(target: Element) { this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as any); }
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    document.body.innerHTML = '<a id="tiny" href="https://store.steampowered.com/app/99/"><img></a><a id="cover" href="https://store.steampowered.com/app/44/"><img></a>';
    const tiny = document.getElementById("tiny")!;
    const cover = document.getElementById("cover")!;
    vi.spyOn(tiny, "getBoundingClientRect").mockReturnValue({ width: 24, height: 24 } as DOMRect);
    vi.spyOn(cover, "getBoundingClientRect").mockReturnValue({ width: 231, height: 87 } as DOMRect);

    installStoreTiles({
      flag: "🇺🇦", languages: ["ukrainian"], position: "top-left",
      catalog: { "44": { installed: false, has_update: false } },
      cached: {},
      labels: { official: "Офіційна", community: "Спільнота", installed: "Встановлено" },
    });
    expect(observer!.observe).toHaveBeenCalledTimes(1);
    expect(observer!.observe).toHaveBeenCalledWith(cover);
    observer!.show(cover);
    await vi.advanceTimersByTimeAsync(0);
    expect(cover.textContent).toBe("🇺🇦 LBK");
    expect(tiny.querySelector(".decky-localization-tile-badge")).toBeNull();
  });

  it("aligns badges strictly onto cover image wrappers when tiles include footers or extra height", () => {
    let observer: FakeIntersectionObserver;
    class FakeIntersectionObserver {
      constructor(private callback: IntersectionObserverCallback) { observer = this; }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
      show(target: Element) { this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this as any); }
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    vi.stubGlobal("fetch", vi.fn());

    document.body.innerHTML = `
      <a id="discounts" href="https://store.steampowered.com/app/44/">
        <div id="de-wrap"><img id="de-img" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/44/hero.jpg"></div>
        <div id="de-price">-40%</div>
      </a>
      <a id="calendar" href="https://store.steampowered.com/app/45/">
        <div id="cal-wrap"><img id="cal-img" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/45/cap.jpg"></div>
      </a>
    `;
    const deTile = document.getElementById("discounts")!;
    const deWrap = document.getElementById("de-wrap")!;
    const deImg = document.getElementById("de-img")!;
    const calTile = document.getElementById("calendar")!;
    const calWrap = document.getElementById("cal-wrap")!;
    const calImg = document.getElementById("cal-img")!;

    vi.spyOn(deTile, "getBoundingClientRect").mockReturnValue({ width: 261, height: 344, top: 0, left: 0, right: 261, bottom: 344 } as DOMRect);
    vi.spyOn(deWrap, "getBoundingClientRect").mockReturnValue({ width: 261, height: 308, top: 0, left: 0, right: 261, bottom: 308 } as DOMRect);
    vi.spyOn(deImg, "getBoundingClientRect").mockReturnValue({ width: 261, height: 308, top: 0, left: 0, right: 261, bottom: 308 } as DOMRect);

    vi.spyOn(calTile, "getBoundingClientRect").mockReturnValue({ width: 244, height: 146, top: 0, left: 0, right: 244, bottom: 146 } as DOMRect);
    vi.spyOn(calWrap, "getBoundingClientRect").mockReturnValue({ width: 244, height: 146, top: 0, left: 0, right: 244, bottom: 146 } as DOMRect);
    vi.spyOn(calImg, "getBoundingClientRect").mockReturnValue({ width: 244, height: 140, top: 0, left: 0, right: 244, bottom: 140 } as DOMRect);

    installStoreTiles({
      flag: "🇺🇦",
      languages: ["ukrainian"],
      position: "bottom-right",
      catalog: { "44": { installed: false, has_update: false }, "45": { installed: true, has_update: false } },
      cached: {},
      labels: { official: "Офіційна", community: "Спільнота", installed: "Встановлено" },
    });

    observer!.show(deTile);
    observer!.show(calTile);

    const deBadge = deWrap.querySelector(":scope > .decky-localization-tile-badge") as HTMLElement | null;
    expect(deBadge?.textContent).toBe("🇺🇦 LBK");
    expect(deBadge?.style.bottom).toBe("6px");
    expect(deBadge?.style.right).toBe("6px");

    const calBadge = calWrap.querySelector(":scope > .decky-localization-tile-badge") as HTMLElement | null;
    expect(calBadge?.textContent).toBe("🇺🇦 ✓");
    expect(calBadge?.style.bottom).toBe("12px");
    expect(calBadge?.style.right).toBe("6px");
  });
});

describe("bundle and cart covers", () => {
  afterEach(() => {
    (window as any).__localizationTilesCleanup?.();
    document.body.innerHTML = "";
    history.replaceState({}, "", "/");
    vi.unstubAllGlobals();
  });

  it("finds the bundle row and a cart cover with an app image", () => {
    const observed: Element[] = [];
    let show: (el: Element) => void = () => {};
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { show = el => callback([{ target: el, isIntersecting: true } as IntersectionObserverEntry], this as any); }
      observe(el: Element) { observed.push(el); }
      unobserve() {}
      disconnect() {}
    });
    history.replaceState({}, "", "/cart/");
    document.body.innerHTML = `<div class="bundle_package_item"><div class="tab_item" data-ds-appid="42"><a class="tab_item_overlay" href="https://store.steampowered.com/app/42/"><img src="blank.gif"></a><div class="tab_item_cap"><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/42/capsule.jpg"></div></div></div><div id="cart-cover"><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/43/capsule.jpg"></div>`;
    installStoreTiles({ flag: "🇺🇦", languages: ["ukrainian"], position: "top-left", catalog: {}, cached: { "42": "OFFICIAL", "43": "OFFICIAL" }, labels: { official: "Official", community: "Community", installed: "Installed" } });
    expect(observed).toContain(document.querySelector('.tab_item'));
    expect(observed).toContain(document.getElementById('cart-cover'));
    observed.forEach(show);
    expect(document.querySelectorAll('.decky-localization-tile-badge')).toHaveLength(2);
  });
});

describe("bundle cover aggregation", () => {
  afterEach(() => {
    (window as any).__localizationTilesCleanup?.();
    document.body.innerHTML = "";
    history.replaceState({}, "", "/");
    vi.unstubAllGlobals();
  });
  it.each([true, false])("shows a flag only when every app is supported: %s", async (allSupported) => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
    history.replaceState({}, "", "/cart/");
    document.body.innerHTML = '<div><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/bundles/99682/header.jpg"></div>';
    const bundle = { m_rgItems: [{ m_rgIncludedAppIDs: [1] }, { m_rgIncludedAppIDs: [2] }] };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.startsWith("/bundle/")
      ? { ok: true, text: async () => `<div data-ds-bundle-data='${JSON.stringify(bundle)}'></div>` }
      : { ok: true, json: async () => { const id = new URL(url, location.href).searchParams.get("appids")!; return { [id]: { success: true, data: { supported_languages: id === "2" && !allSupported ? "English" : "Ukrainian" } } }; } }));
    installStoreTiles({ flag: "🇺🇦", languages: ["ukrainian"], position: "top-left", catalog: {}, cached: {}, labels: { official: "Official", community: "Community", installed: "Installed" } });
    await vi.waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(3));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(document.querySelectorAll('.decky-localization-tile-badge')).toHaveLength(allSupported ? 1 : 0);
  });
});

describe("bundle community coverage", () => {
  afterEach(() => {
    (window as any).__localizationTilesCleanup?.();
    delete (window as any).__localizationBundleCommunity;
    document.body.innerHTML = "";
    history.replaceState({}, "", "/");
    vi.unstubAllGlobals();
  });
  it("uses LBK and the community lookup and only shows a badge when all games are covered", async () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
    history.replaceState({}, "", "/cart/");
    document.body.innerHTML = '<div><img src="https://shared.fastly.steamstatic.com/store_item_assets/steam/bundles/99682/header.jpg"></div>';
    const bundle = { m_rgItems: [{ m_rgIncludedAppIDs: [1] }, { m_rgIncludedAppIDs: [2] }] };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.startsWith("/bundle/")
      ? { ok: true, text: async () => `<div data-ds-bundle-data='${JSON.stringify(bundle)}'></div>` }
      : { ok: true, json: async () => { const id = new URL(url, location.href).searchParams.get("appids")!; return { [id]: { success: true, data: { name: `Game ${id}`, supported_languages: "English" } } }; } }));
    const community = vi.fn((value: string) => {
      const request = JSON.parse(value);
      queueMicrotask(() => (window as any).__localizationBundleResult(request.token, "COMMUNITY"));
    });
    (window as any).__localizationBundleCommunity = community;
    installStoreTiles({ communityLookup: true, flag: "🇺🇦", languages: ["ukrainian"], position: "top-left", catalog: { "1": { installed: false, has_update: false } }, cached: {}, labels: { official: "Official", community: "Community", installed: "Installed" } });
    await vi.waitFor(() => expect(document.querySelector('.decky-localization-tile-badge')).not.toBeNull());
    const badge = document.querySelector('.decky-localization-tile-badge') as HTMLElement;
    expect(badge.title).toBe("Community");
    expect(community).toHaveBeenCalledOnce();
  });

  it("allows role=presentation app covers on Wishlist and skips bundle page_bg backgrounds", async () => {
    let observer: { show: (el: Element) => void };
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { observer = { show: el => callback([{ target: el, isIntersecting: true } as IntersectionObserverEntry], this as any) }; }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    history.replaceState({}, "", "/bundle/99682/");
    document.body.innerHTML = `
      <a id="wish-tile" href="https://store.steampowered.com/app/2835570/">
        <div id="wish-wrap"><img role="presentation" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2835570/header.jpg"></div>
      </a>
      <div class="game_page_background_ctn"><img class="gameColor" src="https://shared.fastly.steamstatic.com/store_item_assets/steam/bundles/99682/hash/page_bg_raw.jpg"></div>
    `;
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
    installStoreTiles({ flag: "🇺🇦", languages: ["ukrainian"], position: "top-left", catalog: {}, cached: { "2835570": "OFFICIAL" }, labels: { official: "Official", community: "Community", installed: "Installed" } });
    observer!.show(document.getElementById("wish-tile")!);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(document.querySelectorAll("#wish-wrap .decky-localization-tile-badge")).toHaveLength(1);
    expect(document.querySelectorAll(".game_page_background_ctn .decky-localization-tile-badge")).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
