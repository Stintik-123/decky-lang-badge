// decky-lang-badge/src/patches/ThumbnailPatch.ts
import { fetchNoCors, routerHook } from "@decky/api";
import { SettingsContext, ThumbnailPosition } from "../hooks/useSettings";
import { getCachedBadgeStatus } from "../hooks/useBadgeStatus";
import { getLbkCatalogMap, LbkCatalogEntry, lbkRefresh$ } from "../hooks/useLbkTranslations";
import {
    LanguageConfig,
    hasOfficialLanguageInAppStore,
    isOfficialLanguageInStoreText,
    resolveTargetLanguage,
} from "../languages";
import { logger } from "../logger";

const log = logger.component("ThumbnailPatch");

const BADGE_CLASS = "ukr-thumb-badge";

let cachedBigPicWindow: Window | null = null;
let observer: MutationObserver | null = null;
let scanInterval: ReturnType<typeof setInterval> | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let initTimer: ReturnType<typeof setTimeout> | null = null;
let bodyWaitTimer: ReturnType<typeof setTimeout> | null = null;
let activeGeneration = 0;
let catalogMap: Record<string, LbkCatalogEntry> = {};
let catalogLoaded = false;

const THUMB_GEN_KEY = "__ukrBadgeThumbGeneration";

function isStaleInstance(): boolean {
    if (activeGeneration === 0) return true;
    try {
        if (typeof window !== "undefined" && (window as any)[THUMB_GEN_KEY] !== activeGeneration) {
            return true;
        }
    } catch {
        // ignore
    }
    return false;
}

const searchOfficialCache = new Map<string, boolean>();
const searchPending = new Set<string>();
const searchQueue: Array<{ appId: string; lang: LanguageConfig }> = [];
let searchRunning = 0;
let searchPausedUntil = 0;
let searchTimer: ReturnType<typeof setTimeout> | null = null;

export function isSearchRoute(pathname: string): boolean {
    const clean = (pathname || "").trim().toLowerCase();
    return clean === "/search" || clean.startsWith("/search/");
}

export function isHomeRoute(pathname: string): boolean {
    const clean = (pathname || "").trim().toLowerCase();
    return clean === "/" || clean === "/library/home" || clean.startsWith("/library/home/");
}

/**
 * Home "Recent Games" shelf cards sit above `[id*="WhatsNew_Content"]` where Valve puts
 * Verified/Controller icons at bottom-right, so badges stay anchored at top-right.
 */
export function isRecentGamesTarget(target: Element | null, pathname: string): boolean {
    if (!target || !isHomeRoute(pathname)) return false;
    return !target.closest('[id*="WhatsNew_Content"]');
}

export function resolveThumbnailPosition(
    target: Element | null,
    pathname: string,
    configured?: ThumbnailPosition
): ThumbnailPosition {
    if (isSearchRoute(pathname)) return "top-right";
    if (isRecentGamesTarget(target, pathname)) return "top-right";
    return configured || "top-right";
}

function scheduleSearchLookup(appId: string, lang: LanguageConfig): void {
    if (typeof fetchNoCors !== "function" || !/^\d+$/.test(appId)) return;
    const key = `${lang.code}:${appId}`;
    if (searchOfficialCache.has(key) || searchPending.has(key)) return;
    searchPending.add(key);
    searchQueue.push({ appId, lang });
    if (!searchTimer && searchRunning < 4) {
        void drainSearchQueue();
    }
}

async function drainSearchQueue(): Promise<void> {
    searchTimer = null;
    if (isStaleInstance()) return;
    if (Date.now() < searchPausedUntil) {
        searchTimer = setTimeout(() => void drainSearchQueue(), searchPausedUntil - Date.now());
        return;
    }
    while (searchRunning < 4 && searchQueue.length) {
        const next = searchQueue.shift()!;
        const key = `${next.lang.code}:${next.appId}`;
        searchRunning++;
        void (async () => {
            let requeued = false;
            try {
                const resp = await fetchNoCors(`https://store.steampowered.com/api/appdetails?appids=${next.appId}&l=en&filters=basic`);
                if (resp?.status === 429) {
                    searchPausedUntil = Date.now() + 60000;
                    searchQueue.unshift(next);
                    requeued = true;
                    return;
                }
                const data = await resp?.json?.();
                const entry = data?.[next.appId];
                if (entry?.success && typeof entry.data?.supported_languages === "string") {
                    searchOfficialCache.set(
                        key,
                        isOfficialLanguageInStoreText(entry.data.supported_languages, next.lang)
                    );
                    debouncedScan();
                }
            } catch {
                // Keep retriable on future visits
            } finally {
                if (!requeued) searchPending.delete(key);
                searchRunning--;
                if (searchQueue.length && !searchTimer) {
                    searchTimer = setTimeout(() => void drainSearchQueue(), 150);
                }
            }
        })();
    }
}

export function hasOfficialUkrainianInAppStore(appId: string): boolean {
    return hasOfficialLanguageInAppStore(appId, resolveTargetLanguage("uk"));
}

function getCurrentSteamPathname(): string {
    try {
        return (
            (window as any)?.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.m_history?.location?.pathname || ""
        );
    } catch {
        return "";
    }
}

function getBigPictureWindow(): Window | null {
    if (cachedBigPicWindow && !cachedBigPicWindow.closed) {
        return cachedBigPicWindow;
    }

    try {
        const win: Window | undefined =
            (window as any)?.SteamUIStore?.WindowStore?.GamepadUIMainWindowInstance?.BrowserWindow;
        if (win && !win.closed && win.document) {
            cachedBigPicWindow = win;
            return win;
        }
    } catch {
        // fallback below
    }

    try {
        const dfl = (window as any)?.DFL;
        if (typeof dfl?.getGamepadNavigationTrees === "function") {
            const navTrees = dfl.getGamepadNavigationTrees();
            for (const tree of navTrees || []) {
                try {
                    const win: Window | undefined = tree?.m_window;
                    if (!win || win.closed || !win.document) continue;
                    const count =
                        win.document.querySelectorAll('div[role="gridcell"], div[role="listitem"]').length;
                    if (count > 0) {
                        cachedBigPicWindow = win;
                        return win;
                    }
                } catch {
                    continue;
                }
            }
        }
    } catch {
        // ignore
    }

    return null;
}

export function isNonGameRoute(pathname: string): boolean {
    const clean = (pathname || "").trim().toLowerCase();
    if (!clean) return false;
    return (
        clean.startsWith("/library/app/") ||
        clean === "/media" ||
        clean.startsWith("/media/") ||
        clean === "/apprunning" ||
        clean.startsWith("/apprunning/") ||
        clean === "/settings" ||
        clean.startsWith("/settings/") ||
        clean.startsWith("/downloads") ||
        clean.startsWith("/notifications") ||
        clean.startsWith("/friends") ||
        clean.startsWith("/chat")
    );
}

export function isMediaOrNonCoverImage(src: string): boolean {
    if (!src) return false;
    if (/library_hero|_hero\.|\/logo\.|logo_\d+|_logo\.|\/icon/i.test(src)) {
        return true;
    }
    return /\/gamerecordings\/|\/screenshots\/|\/overlays\/thumbnail|\/ugc\/|steamusercontent|steamuserimages|screenshot|recording|timeline|clip_|^blob:|^data:/i.test(
        src
    );
}

export function isTooSmallCoverImage(img: HTMLImageElement | null | undefined, isSearch = false): boolean {
    if (!img) return false;
    try {
        const rect = img.getBoundingClientRect();
        if (rect.width <= 0 && rect.height <= 0) return false;
        const minW = 60;
        const minH = isSearch ? 28 : 40;
        return rect.width < minW || rect.height < minH;
    } catch {
        return false;
    }
}

/**
 * Excludes What's New news/update feed cards (e.g. "Recently updated on this device"
 * 32x32 game icons inside virtualized list rows) while keeping real game capsules.
 */
export function isNewsOrUpdateFeedCard(
    target: Element | null,
    img?: HTMLImageElement | null,
    isSearch = false
): boolean {
    if (isTooSmallCoverImage(img, isSearch)) {
        return true;
    }
    if (!target || isSearch) return false;
    if (!target.closest('[id*="WhatsNew_Content"]')) return false;
    if (target.closest('._2jcrulL_vwJBIBN9YE25y0')) return true;

    const src = img?.src || "";
    const isNamedCoverAsset = /(?:library_600x900|library_capsule|library_header|capsule_|\/header\.)/i.test(src);
    if (target.parentElement?.classList?.contains("ReactVirtualized__Grid__innerScrollContainer") && !isNamedCoverAsset) {
        return true;
    }

    const hasSiblingTextBlock = Array.from(target.children).some(
        (child) =>
            child.tagName !== "IMG" &&
            child.tagName !== "INPUT" &&
            !child.classList.contains(BADGE_CLASS) &&
            (child.textContent || "").trim().length > 0
    );
    return hasSiblingTextBlock && !isNamedCoverAsset;
}

export function isMediaCardElement(el: Element | null): boolean {
    if (!el) return false;
    if (el.tagName === "VIDEO" || Boolean(el.querySelector("video"))) {
        return true;
    }
    let cur: Element | null = el;
    for (let i = 0; i < 6 && cur; i++) {
        const attrs = [
            typeof cur.className === "string" ? cur.className : "",
            cur.getAttribute("data-testid") || "",
            cur.getAttribute("id") || "",
        ].join(" ");
        if (
            /(?:mediagrid|mediaitem|medialist|mediacard|mediathumbnail|mediapage|mediacontainer|screenshot|gamerecording|recordingcard|videoclip|timeline)/i.test(
                attrs
            )
        ) {
            return true;
        }
        cur = cur.parentElement;
    }
    return false;
}

function extractAppIdFromImage(img: HTMLImageElement | null): string | null {
    const src = img?.src;
    if (!src || isMediaOrNonCoverImage(src)) return null;

    let match = src.match(/\/(?:store_item_assets\/)?steam\/apps\/(\d+)\//i);
    if (match) return match[1];

    match = src.match(/\/assets\/(\d+)\//);
    if (match) return match[1];

    match = src.match(/\/customimages\/(\d+)p?\.(jpg|jpeg|png|webp)/i);
    if (match) return match[1];

    match = src.match(/rungameid\/(\d+)/i);
    if (match) return match[1];

    match = src.match(/\/(\d{4,})(?:[p._-][a-z]*)?\.(?:jpg|jpeg|png|webp)/i);
    if (match) return match[1];

    return null;
}

function getCoverImage(capsule: Element): HTMLImageElement | null {
    const imgs = Array.from(capsule.querySelectorAll("img"));
    for (const img of imgs) {
        if (img.getAttribute("role") === "presentation") continue;
        if (img.src && !isMediaOrNonCoverImage(img.src)) {
            return img;
        }
    }
    return imgs.find((i) => i.getAttribute("role") !== "presentation") || null;
}

export function extractCapsuleAppId(capsule: Element): string | null {
    if (isMediaCardElement(capsule)) {
        return null;
    }

    const dataId = capsule.getAttribute("data-id") || capsule.getAttribute("data-appid");
    if (dataId && /^\d+$/.test(dataId)) {
        return dataId;
    }

    // Check React fiber props on capsule and immediate children
    try {
        const elementsToCheck = [capsule, ...Array.from(capsule.querySelectorAll("*")).slice(0, 12)];
        for (const el of elementsToCheck) {
            const fiberKey = Object.keys(el).find(
                (k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$")
            );
            if (!fiberKey) continue;

            let fiber = (el as any)[fiberKey];
            let depth = 0;
            while (fiber && depth < 5) {
                const props = fiber.memoizedProps || fiber.return?.memoizedProps;
                if (props) {
                    const rawType = String(props.item?.type || props.type || "").toLowerCase();
                    if (
                        props.screenshot ||
                        props.clip ||
                        props.recording ||
                        props.timeline ||
                        props.mediaItem ||
                        props.item?.clip_id ||
                        props.item?.recording_id ||
                        props.item?.screenshot_id ||
                        props.item?.timeline_id ||
                        props.item?.media_type ||
                        props.item?.date_recorded ||
                        rawType === "screenshot" ||
                        rawType === "clip" ||
                        rawType === "recording"
                    ) {
                        return null;
                    }

                    const id =
                        props.appid ||
                        props.appId ||
                        props.unAppID ||
                        props.nAppID ||
                        props.m_unAppID ||
                        props.overview?.appid ||
                        props.appOverview?.appid ||
                        props.app?.appid ||
                        props.game?.appid ||
                        props.item?.appid ||
                        props.assetAppId ||
                        props.strAppId;
                    if (id && /^\d+$/.test(String(id))) {
                        return String(id);
                    }
                }
                fiber = fiber.return;
                depth++;
            }
        }
    } catch {
        // ignore
    }

    // Check anchor hrefs
    try {
        const anchor = capsule.tagName.toLowerCase() === "a" ? capsule : capsule.querySelector("a");
        const href = anchor?.getAttribute("href");
        if (href) {
            const match =
                href.match(/\/app\/(\d+)/i) ||
                href.match(/\/details\/(\d+)/i) ||
                href.match(/run\/(\d+)/i);
            if (match) return match[1];
        }
    } catch {
        // ignore
    }

    const coverImg = getCoverImage(capsule);
    if (coverImg?.src && isMediaOrNonCoverImage(coverImg.src)) {
        return null;
    }

    return extractAppIdFromImage(coverImg);
}

function getPositionStyles(pos: ThumbnailPosition): string {
    switch (pos) {
        case "top-right":
            return "top: 6px; right: 6px;";
        case "bottom-left":
            return "bottom: 6px; left: 6px;";
        case "bottom-right":
            return "bottom: 6px; right: 6px;";
        case "top-left":
        default:
            return "top: 6px; left: 6px;";
    }
}

interface ThumbBadgeSpec {
    key: string;
    bg: string;
    color: string;
    text: string;
}

export function resolveThumbnailBadge(
    appId: string,
    lbkEnabled: boolean,
    map: Record<string, LbkCatalogEntry> = catalogMap,
    targetLang?: LanguageConfig
): ThumbBadgeSpec | null {
    const lang = targetLang ?? resolveTargetLanguage(SettingsContext.value.targetLanguage);
    const useLbk = Boolean(lang.hasUkrainianCommunity && lbkEnabled);
    const lbkEntry = useLbk ? map[appId] : undefined;

    // 1. Installed via LBK Launcher takes highest priority (Ukrainian only)
    if (lbkEntry?.installed) {
        return {
            key: lbkEntry.has_update ? "lbk-update" : "lbk-installed",
            bg: "#10b981",
            color: "#ffffff",
            text: lbkEntry.has_update ? `${lang.flag} ⬆` : `${lang.flag} ✓`,
        };
    }

    // 2. Official Steam support (instant local bitfield for any of 30 languages, cached OFFICIAL, or search cache)
    const cachedStatus = getCachedBadgeStatus(appId, lang.code);
    if (
        cachedStatus === "OFFICIAL" ||
        hasOfficialLanguageInAppStore(appId, lang) ||
        searchOfficialCache.get(`${lang.code}:${appId}`) === true
    ) {
        return {
            key: "official",
            bg: "#28a745",
            color: "#ffffff",
            text: lang.flag,
        };
    }

    // 3. Community translation available in LBK Launcher (Ukrainian only)
    if (lbkEntry) {
        return {
            key: "lbk-available",
            bg: "#ffc107",
            color: "#000000",
            text: `${lang.flag} LBK`,
        };
    }

    // 4. Cached community localization
    if (cachedStatus === "COMMUNITY") {
        return {
            key: "community",
            bg: "#ffc107",
            color: "#000000",
            text: lang.flag,
        };
    }

    return null;
}

function applyBadgeToTarget(
    target: HTMLElement,
    appId: string | null,
    win: Window,
    isSearch = false,
    pathname = "",
    img?: HTMLImageElement | null
): void {
    const settings = SettingsContext.value;
    if (!settings.showOnThumbnails) return;

    let existing = target.querySelector(`:scope > .${BADGE_CLASS}`) as HTMLElement | null;

    if (!appId || isNewsOrUpdateFeedCard(target, img, isSearch)) {
        existing?.remove();
        return;
    }

    const targetLang = resolveTargetLanguage(settings.targetLanguage);
    const spec = resolveThumbnailBadge(appId, settings.enableLbkIntegration !== false, catalogMap, targetLang);
    if (!spec) {
        existing?.remove();
        if (isSearch) {
            scheduleSearchLookup(appId, targetLang);
        }
        return;
    }

    let isCompact = false;
    // Skip tiny icons (e.g. 32x32 feed icons) and giant hero banners (> 550px)
    try {
        const rect = target.getBoundingClientRect();
        const minW = isSearch ? 70 : 80;
        const maxW = isSearch ? 700 : 550;
        const minH = isSearch ? 32 : 60;
        if (
            (rect.width > 0 && (rect.width < minW || rect.width > maxW)) ||
            (rect.height > 0 && (rect.height < minH || rect.height > 550))
        ) {
            existing?.remove();
            return;
        }
    } catch {
        // ignore
    }

    const pos = resolveThumbnailPosition(target, pathname, settings.thumbnailPosition);
    const signature = `${targetLang.code}:${appId}:${spec.key}:${pos}`;

    if (existing) {
        if (existing.getAttribute("data-ukr-sig") === signature) {
            return;
        }
        existing.remove();
    }

    try {
        const computed = win.getComputedStyle(target);
        if (computed.position === "static") {
            target.style.position = "relative";
        }
    } catch {
        // ignore
    }

    const badge = win.document.createElement("div");
    badge.className = BADGE_CLASS;
    badge.setAttribute("data-ukr-sig", signature);
    badge.style.cssText = [
        "position: absolute",
        getPositionStyles(pos),
        "z-index: 4",
        `background: ${spec.bg}`,
        `color: ${spec.color}`,
        isSearch ? "padding: 1px 5px" : "padding: 2px 6px",
        "border-radius: 6px",
        isSearch ? "font-size: 10px" : "font-size: 11px",
        "font-weight: 800",
        "line-height: 1.25",
        "white-space: nowrap",
        'font-family: "Motiva Sans", sans-serif',
        "box-shadow: 0 2px 6px rgba(0,0,0,0.45)",
        "pointer-events: none",
        "user-select: none",
        "display: inline-flex",
        "align-items: center",
        "gap: 3px",
    ].join("; ");
    badge.textContent = spec.text;
    target.appendChild(badge);
}

function cleanupAllThumbBadges(): void {
    const win = getBigPictureWindow();
    if (!win?.document) return;
    win.document.querySelectorAll(`.${BADGE_CLASS}`).forEach((el) => el.remove());
}

function scanCapsules(): void {
    if (isStaleInstance()) {
        stopObserving();
        return;
    }
    const settings = SettingsContext.value;
    if (!settings.showOnThumbnails) {
        cleanupAllThumbBadges();
        return;
    }

    // Do not overlay thumbnail badges on game detail pages, Media manager, or system routes
    const pathname = getCurrentSteamPathname();
    if (isNonGameRoute(pathname)) {
        cleanupAllThumbBadges();
        return;
    }

    const win = getBigPictureWindow();
    if (!win?.document) return;

    const isSearch = isSearchRoute(pathname);
    const visitedTargets = new Set<HTMLElement>();

    // Pass 1: Direct cover images (works in Home, Gallery Mode, Carousel, Mini Carousel, Deck-Shelves, Library, Search)
    const coverImgs = win.document.querySelectorAll<HTMLImageElement>(
        'img[src*="/assets/"], img[src*="/customimages/"], img[src*="/steam/apps/"]'
    );
    coverImgs.forEach((img) => {
        if (img.getAttribute("role") === "presentation") return;
        const target = img.parentElement;
        if (!target || visitedTargets.has(target)) return;
        visitedTargets.add(target);
        if (
            isMediaOrNonCoverImage(img.src) ||
            isMediaCardElement(target) ||
            isNewsOrUpdateFeedCard(target, img, isSearch)
        ) {
            target.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
            return;
        }
        const appId = extractAppIdFromImage(img);
        if (!appId) {
            target.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
            return;
        }
        applyBadgeToTarget(target, appId, win, isSearch, pathname, img);
    });

    // Pass 2: Standard Steam gridcells/listitems fallback (for Fiber/data-id capsules without /assets/ URL)
    const capsules = win.document.querySelectorAll('div[role="gridcell"], div[role="listitem"]');
    capsules.forEach((capsule) => {
        const img = getCoverImage(capsule);
        const target = (img?.parentElement || capsule) as HTMLElement;
        if (!target || visitedTargets.has(target)) return;
        if (!img && capsule.querySelector(`.${BADGE_CLASS}`)) return;
        visitedTargets.add(target);
        if (
            isMediaCardElement(capsule) ||
            isMediaCardElement(target) ||
            isNewsOrUpdateFeedCard(target, img, isSearch) ||
            isNewsOrUpdateFeedCard(capsule, img, isSearch) ||
            (img?.src && isMediaOrNonCoverImage(img.src))
        ) {
            target.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
            capsule.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
            return;
        }
        const appId = extractCapsuleAppId(capsule);
        applyBadgeToTarget(target, appId, win, isSearch, pathname, img);
    });
}

function debouncedScan(): void {
    if (isStaleInstance()) {
        stopObserving();
        return;
    }
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        debounceTimer = null;
        if (!isStaleInstance()) scanCapsules();
    }, 120);
}

async function refreshCatalogAndScan(): Promise<void> {
    if (isStaleInstance()) return;
    if (SettingsContext.value.enableLbkIntegration !== false) {
        const res = await getLbkCatalogMap();
        if (isStaleInstance()) return;
        if (res.available) {
            catalogMap = res.games;
            catalogLoaded = true;
            log.info(`Loaded LBK catalog map: ${Object.keys(catalogMap).length} games`);
        }
    } else {
        catalogMap = {};
        catalogLoaded = false;
    }
    if (!isStaleInstance()) scanCapsules();
}

function stopObserving(): void {
    if (observer) {
        observer.disconnect();
        observer = null;
    }
    if (scanInterval) {
        clearInterval(scanInterval);
        scanInterval = null;
    }
    if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
    }
    if (initTimer) {
        clearTimeout(initTimer);
        initTimer = null;
    }
    if (bodyWaitTimer) {
        clearTimeout(bodyWaitTimer);
        bodyWaitTimer = null;
    }
    if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
    }
}

function startObserving(): void {
    stopObserving();
    if (isStaleInstance()) return;

    if (!SettingsContext.value.showOnThumbnails) {
        cleanupAllThumbBadges();
        return;
    }

    const win = getBigPictureWindow();
    if (!win?.document?.body) {
        bodyWaitTimer = setTimeout(() => {
            bodyWaitTimer = null;
            if (!isStaleInstance() && SettingsContext.value.showOnThumbnails) startObserving();
        }, 1200);
        return;
    }

    if (!catalogLoaded) {
        void refreshCatalogAndScan();
    } else {
        scanCapsules();
    }

    observer = new MutationObserver((mutations) => {
        const hasExternalAddition = mutations.some((m) =>
            Array.from(m.addedNodes).some(
                (node) => !((node as Element)?.nodeType === 1 && (node as Element)?.classList?.contains?.(BADGE_CLASS))
            )
        );
        if (hasExternalAddition) {
            debouncedScan();
        }
    });

    // Observe document.body directly so route changes never detach the observer
    observer.observe(win.document.body, { childList: true, subtree: true });

    scanInterval = setInterval(scanCapsules, 1500);
}

export function initThumbnailPatch(): () => void {
    // Clean up any previous hot-reloaded instance to prevent duplicate observers fighting
    try {
        (window as any).__ukrBadgeThumbCleanup?.();
    } catch {
        // ignore
    }

    const gen = (Number((window as any)[THUMB_GEN_KEY]) || 0) + 1;
    (window as any)[THUMB_GEN_KEY] = gen;
    activeGeneration = gen;

    const homePatch = routerHook.addPatch("/library/home", (tree: any) => {
        setTimeout(scanCapsules, 100);
        return tree;
    });
    const libraryPatch = routerHook.addPatch("/library", (tree: any) => {
        setTimeout(scanCapsules, 100);
        return tree;
    });
    const searchPatch = routerHook.addPatch("/search", (tree: any) => {
        setTimeout(scanCapsules, 100);
        return tree;
    });

    let lastLbkEnabled = SettingsContext.value.enableLbkIntegration !== false;
    const settingsSub = SettingsContext.subscribe((settings) => {
        const nowLbkEnabled = settings.enableLbkIntegration !== false;
        const lbkReenabled = nowLbkEnabled && !lastLbkEnabled;
        lastLbkEnabled = nowLbkEnabled;
        if (!nowLbkEnabled) {
            catalogMap = {};
            catalogLoaded = false;
        }
        if (!settings.showOnThumbnails) {
            stopObserving();
            cleanupAllThumbBadges();
        } else {
            cleanupAllThumbBadges();
            startObserving();
            if (lbkReenabled) {
                void refreshCatalogAndScan();
            }
        }
    });

    const lbkSub = lbkRefresh$.subscribe(() => {
        void refreshCatalogAndScan();
    });

    // Initial kick-off in case user is already on Home/Library
    initTimer = setTimeout(() => {
        initTimer = null;
        if (isStaleInstance()) return;
        void refreshCatalogAndScan();
        startObserving();
    }, 500);

    const cleanup = () => {
        if (activeGeneration === gen) {
            activeGeneration = 0;
        }
        if ((window as any)[THUMB_GEN_KEY] === gen) {
            (window as any)[THUMB_GEN_KEY] = gen + 1;
        }
        routerHook.removePatch("/library/home", homePatch);
        routerHook.removePatch("/library", libraryPatch);
        routerHook.removePatch("/search", searchPatch);
        settingsSub.unsubscribe();
        lbkSub.unsubscribe();
        stopObserving();
        cleanupAllThumbBadges();
        cachedBigPicWindow = null;
        if ((window as any).__ukrBadgeThumbCleanup === cleanup) {
            delete (window as any).__ukrBadgeThumbCleanup;
        }
    };

    (window as any).__ukrBadgeThumbCleanup = cleanup;
    return cleanup;
}
