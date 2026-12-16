interface TileConfig {
    flag: string;
    communityLookup?: boolean;
    languages: string[];
    position: string;
    catalog: Record<string, { installed: boolean; has_update: boolean }>;
    cached: Record<string, "OFFICIAL" | "COMMUNITY" | "NONE">;
    labels: { official: string; community: string; installed: string };
}

// This function is serialized into the Steam Store's separate browser context.
export function installStoreTiles(config: TileConfig): void {
    const page = window as any;
    page.__localizationTilesCleanup?.();
    const badgeClass = "decky-localization-tile-badge";
    const attached = new Map<HTMLElement, string>();
    const visibleCards = new Set<HTMLElement>();
    const results = new Map<string, boolean>();
    const pending = new Set<string>();
    const queue: string[] = [];
    const controllers = new Set<AbortController>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scanTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let running = 0;
    let pausedUntil = 0;

    const isIgnoredImg = (img: HTMLImageElement): boolean => {
        const src = img.getAttribute("src") || "";
        if (img.getAttribute("role") === "presentation" && !/\/(?:apps|bundles)\/\d+\//i.test(src)) return true;
        if (img.classList?.contains("curator_capsule_avatar")) return true;
        if (img.closest?.(".avatar, .curator_capsule_link, .main_reason_topseller")) return true;
        return /blank\.gif|rank_icon|\/avatars\//i.test(src);
    };

    const getCoverImage = (root: Element | null | undefined): HTMLImageElement | null => {
        if (!root) return null;
        const explicit = root.querySelector?.(".match_img img, .search_capsule img, img.tab_row_capsule, img.sale_capsule_image") as HTMLImageElement | null;
        if (explicit && !isIgnoredImg(explicit)) return explicit;
        const imgs = Array.from(root.querySelectorAll?.("img") || []) as HTMLImageElement[];
        let best: HTMLImageElement | null = null;
        let bestArea = -1;
        for (const img of imgs) {
            if (isIgnoredImg(img)) continue;
            const r = img.getBoundingClientRect?.();
            const area = r ? r.width * r.height : 0;
            if (!best || area > bestArea) {
                best = img;
                bestArea = area;
            }
        }
        return best;
    };

    const getBadgeTarget = (tile: HTMLElement): HTMLElement => {
        if (tile.matches?.("a.match")) {
            return (tile.querySelector?.(".match_img") as HTMLElement) || tile;
        }
        if (tile.matches?.("a.search_result_row")) {
            return (tile.querySelector?.(".search_capsule") as HTMLElement) || tile;
        }
        const capsule = tile.querySelector?.(".tab_item_header.capsule_image_ctn, .tab_item_header .capsule_image_ctn, .capsule_image_ctn") as HTMLElement | null;
        if (capsule) return capsule;
        const cover = getCoverImage(tile);
        if (cover?.parentElement && cover.parentElement !== tile && tile.contains(cover.parentElement)) {
            return cover.parentElement;
        }
        return tile;
    };

    const ensureRelative = (el: HTMLElement) => {
        if (getComputedStyle(el).position === "static") {
            el.dataset.localizationOriginalPosition = el.style.position;
            el.style.position = "relative";
        }
    };

    const apply = (tile: HTMLElement, appId: string) => {
        if (!tile.isConnected || attached.get(tile) !== appId) return;
        const target = getBadgeTarget(tile);
        target.querySelector(`:scope > .${badgeClass}`)?.remove();
        tile.querySelector(`.${badgeClass}`)?.remove();
        const entry = config.catalog[appId];
        const official = results.get(appId) ?? (config.cached[appId] === "OFFICIAL");
        const text = entry?.installed ? `${config.flag} ${entry.has_update ? "⬆" : "✓"}`
            : official ? config.flag : entry ? `${config.flag} LBK` : config.cached[appId] === "COMMUNITY" ? config.flag : "";
        if (!text) return;

        const coverImg = getCoverImage(target) || getCoverImage(tile);
        const targetRect = target.getBoundingClientRect();
        const imgRect = coverImg?.getBoundingClientRect();
        const hasBgCapsule = target.hasAttribute?.("data-background-image2x-url") || target.hasAttribute?.("data-background-image-url");
        if (!hasBgCapsule && coverImg && imgRect && imgRect.width > 0 && (imgRect.width < 32 || imgRect.height < 16)) {
            if (!coverImg.dataset.localizationLoadHooked) {
                coverImg.dataset.localizationLoadHooked = "1";
                coverImg.addEventListener("load", () => {
                    delete coverImg.dataset.localizationLoadHooked;
                    if (!disposed) apply(tile, appId);
                }, { once: true });
            }
            return;
        }

        let insetTop = 0;
        let insetRight = 0;
        let insetBottom = 0;
        let insetLeft = 0;
        if (coverImg && targetRect.width >= 32 && targetRect.height >= 20 && imgRect && imgRect.width >= 32 && imgRect.height >= 20) {
            const top = Math.max(0, Math.round(imgRect.top - targetRect.top));
            const right = Math.max(0, Math.round(targetRect.right - imgRect.right));
            const bottom = Math.max(0, Math.round(targetRect.bottom - imgRect.bottom));
            const left = Math.max(0, Math.round(imgRect.left - targetRect.left));
            if (top + bottom < targetRect.height - 16 && left + right < targetRect.width - 24) {
                insetTop = top;
                insetRight = right;
                insetBottom = bottom;
                insetLeft = left;
            }
        }

        ensureRelative(target);
        const badge = document.createElement("span");
        badge.className = badgeClass;
        badge.textContent = text;
        badge.setAttribute("aria-label", entry?.installed ? config.labels.installed : official ? config.labels.official : config.labels.community);
        badge.title = badge.getAttribute("aria-label") || "";
        const [vertical, horizontal] = (config.position || "bottom-right").split("-");
        const isCompact = (target.matches?.(".match_img, .search_capsule, .tab_item_header") ?? false) || (!!imgRect && imgRect.height > 0 && imgRect.height < 76);
        const pad = isCompact ? "1px 4px" : "2px 6px";
        const edge = isCompact ? 3 : 6;
        const vertCss = vertical === "bottom" ? `bottom:${edge + insetBottom}px` : `top:${edge + insetTop}px`;
        const horizCss = horizontal === "left" ? `left:${edge + insetLeft}px` : `right:${edge + insetRight}px`;
        badge.style.cssText = `position:absolute;${vertCss};${horizCss};z-index:10;pointer-events:none;border-radius:6px;padding:${pad};font-size:${isCompact ? "10px" : "11px"};font-weight:bold;background:${entry?.installed ? "#10b981" : official ? "#28a745" : "#ffc107"};color:${!official && !entry?.installed ? "#000" : "#fff"}`;
        target.appendChild(badge);
    };

    const processQueue = () => {
        timer = undefined;
        if (disposed) return;
        if (Date.now() < pausedUntil) {
            timer = setTimeout(processQueue, pausedUntil - Date.now());
            return;
        }
        while (running < 4 && queue.length) {
            const appId = queue.shift()!;
            const stillVisible = Array.from(visibleCards).some((tile) => tile.isConnected && attached.get(tile) === appId);
            if (!stillVisible) {
                pending.delete(appId);
                continue;
            }
            running++;
            const controller = new AbortController();
            controllers.add(controller);
            const requestTimer = setTimeout(() => controller.abort(), 10000);
            (async () => {
                let resolved = false;
                try {
                    const response = await fetch(`/api/appdetails?appids=${appId}&l=en&filters=basic`, { signal: controller.signal });
                    if (disposed) return;
                    if (response.status === 429) {
                        pausedUntil = Date.now() + 60000;
                        queue.unshift(appId);
                        return;
                    }
                    if (response.ok) {
                        const data = await response.json();
                        if (data[appId]?.success && typeof data[appId].data?.supported_languages === "string") {
                            const languages = data[appId].data.supported_languages.toLowerCase()
                                .replace(/<br\s*\/?\s*>/g, ",")
                                .replace(/<[^>]*>/g, "")
                                .split(",").map((value: string) => value.replace(/\*/g, "").trim());
                            results.set(appId, config.languages.some((language) => languages.includes(language)));
                            resolved = true;
                        }
                    }
                } catch {
                    // A failed request preserves retryability on a later scroll/visit.
                } finally {
                    clearTimeout(requestTimer);
                    controllers.delete(controller);
                    running--;
                    if (resolved || pausedUntil <= Date.now()) {
                        pending.delete(appId);
                    }
                    if (!disposed) {
                        attached.forEach((id, tile) => { if (id === appId) apply(tile, id); });
                        if (queue.length && !timer) {
                            timer = setTimeout(processQueue, 150);
                        }
                    }
                }
            })();
        }
    };

    const visible = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            const tile = entry.target as HTMLElement;
            if (!entry.isIntersecting) {
                visibleCards.delete(tile);
                continue;
            }
            visibleCards.add(tile);
            const appId = attached.get(tile);
            if (!appId) continue;
            apply(tile, appId);
            if (!results.has(appId) && !pending.has(appId) && !config.catalog[appId]?.installed && !config.cached[appId]) {
                pending.add(appId);
                queue.push(appId);
                if (!timer && running < 4) processQueue();
            }
        }
    });

    const restore = (tile: HTMLElement) => {
        visible.unobserve(tile);
        visibleCards.delete(tile);
        const target = getBadgeTarget(tile);
        target.querySelector(`:scope > .${badgeClass}`)?.remove();
        tile.querySelector(`.${badgeClass}`)?.remove();
        [tile, target].forEach((el) => {
            if (el.dataset.localizationOriginalPosition !== undefined) {
                el.style.position = el.dataset.localizationOriginalPosition;
                delete el.dataset.localizationOriginalPosition;
            }
        });
    };

    const extractAppId = (tile: HTMLElement): string | undefined => {
        const href = tile.getAttribute("href");
        if (href) {
            try {
                const url = new URL(href, location.href);
                if (url.hostname === "store.steampowered.com") {
                    const m = url.pathname.match(/^\/app\/(\d+)(?:\/|$)/);
                    if (m?.[1]) return m[1];
                }
            } catch {
                // fall back to attribute
            }
        }
        if (location.pathname.startsWith("/cart/")) {
            const src = tile.querySelector("img")?.getAttribute("src") || "";
            const match = src.match(/^https:\/\/(?:shared|cdn|store)\.[a-z0-9.-]*steam(?:static|powered)\.com\/(?:store_item_assets\/steam\/)?apps\/(\d+)\//i);
            if (match) return match[1];
        }
        const dsId = tile.getAttribute("data-ds-appid")?.trim();
        if (dsId && /^\d+$/.test(dsId)) return dsId;
        return undefined;
    };

    const bundleChecks = new Map<string, Promise<"official" | "community" | null>>();
    const communityPending = new Map<string, (status: string | null) => void>();
    const bundleInstance = Math.random().toString(36).slice(2);
    let communitySequence = 0;
    page.__localizationBundleResult = (token: string, status: string | null) => communityPending.get(token)?.(status);
    const lookupCommunity = (name: string): Promise<string | null> => new Promise((resolve) => {
        if (typeof page.__localizationBundleCommunity !== "function") { resolve(null); return; }
        const token = `${bundleInstance}-${++communitySequence}`;
        const timeout = setTimeout(() => { communityPending.delete(token); resolve(null); }, 30000);
        communityPending.set(token, (status) => { clearTimeout(timeout); communityPending.delete(token); resolve(status); });
        page.__localizationBundleCommunity(JSON.stringify({ token, name }));
    });
    const bundleCovers = new Map<HTMLImageElement, { id: string; target: HTMLElement; badge?: HTMLElement }>();
    const bundleIdForImage = (img: HTMLImageElement): string | undefined => {
        const rawSrc = img.currentSrc || img.getAttribute("src") || "";
        if (img.classList?.contains("gameColor") || img.classList?.contains("gameTexture") || img.closest?.(".game_page_background_ctn") || /\/page_bg_/i.test(rawSrc)) {
            return undefined;
        }
        const pageId = location.pathname.match(/^\/bundle\/(\d+)(?:\/|$)/)?.[1];
        if (pageId && img.matches("img.package_header")) return pageId;
        if (pageId) return undefined;
        try {
            const url = new URL(rawSrc, location.href);
            if (!/(^|\.)steamstatic\.com$/i.test(url.hostname)) return undefined;
            return url.pathname.match(/\/bundles\/(\d+)\//)?.[1];
        } catch { return undefined; }
    };
    const bundleHasLanguage = async (id: string): Promise<"official" | "community" | null> => {
        const response = await fetch(`/bundle/${id}/`, { credentials: "same-origin" });
        if (!response.ok) throw new Error("Bundle unavailable");
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        const raw = doc.querySelector("[data-ds-bundle-data]")?.getAttribute("data-ds-bundle-data");
        const items = JSON.parse(raw || "null")?.m_rgItems;
        if (!Array.isArray(items) || !items.length || items.length > 100 || items.some((item: any) => !Array.isArray(item.m_rgIncludedAppIDs) || !item.m_rgIncludedAppIDs.length)) throw new Error("Incomplete bundle");
        const ids: string[] = Array.from(new Set<string>(items.flatMap((item: any) => item.m_rgIncludedAppIDs.map(String))));
        if (!ids.length || ids.length > 100 || ids.some((app) => !/^\d+$/.test(app))) throw new Error("Invalid bundle");
        let hasCommunity = false;
        for (const app of ids) {
            if (config.cached[app] === "OFFICIAL") continue;
            const result = await fetch(`/api/appdetails?appids=${app}&l=en&filters=basic`);
            if (!result.ok) throw new Error("Language unavailable");
            const data = (await result.json())[app];
            const supported = data?.data?.supported_languages;
            if (!data?.success || typeof supported !== "string") throw new Error("Language unavailable");
            const langs = supported.toLowerCase().replace(/<br\s*\/?\s*>/g, ",").replace(/<[^>]*>/g, "").split(",").map((value: string) => value.replace(/\*/g, "").trim());
            if (config.languages.some((language) => langs.includes(language))) continue;
            if (config.catalog[app] || config.cached[app] === "COMMUNITY") { hasCommunity = true; continue; }
            if (config.communityLookup && typeof data.data.name === "string" && data.data.name.trim()) {
                const community = await lookupCommunity(data.data.name.trim());
                if (community === "OFFICIAL") continue;
                if (community === "COMMUNITY") { hasCommunity = true; continue; }
            }
            return null;
        }
        return hasCommunity ? "community" : "official";
    };
    const scanBundles = () => {
        if (!/^\/(?:cart|bundle)(?:\/|$)/.test(location.pathname)) return;
        for (const [img, entry] of bundleCovers) {
            if (!img.isConnected || bundleIdForImage(img) !== entry.id || img.parentElement !== entry.target) {
                entry.badge?.remove();
                bundleCovers.delete(img);
            }
        }
        document.querySelectorAll<HTMLImageElement>('img.package_header, img[src*="/bundles/"]').forEach((img) => {
            const id = bundleIdForImage(img);
            const target = img.parentElement;
            if (!id || !target || bundleCovers.has(img)) return;
            if (getComputedStyle(target).display === "none" || getComputedStyle(img).display === "none") return;
            const entry: { id: string; target: HTMLElement; badge?: HTMLElement } = { id, target };
            bundleCovers.set(img, entry);
            if (!bundleChecks.has(id)) bundleChecks.set(id, bundleHasLanguage(id).catch(() => { bundleChecks.delete(id); return null; }));
            bundleChecks.get(id)!.then((supported) => {
                if (disposed || !supported || !img.isConnected || bundleCovers.get(img) !== entry || bundleIdForImage(img) !== id) return;
                ensureRelative(target);
                const badge = document.createElement("span");
                badge.className = badgeClass;
                badge.textContent = config.flag;
                badge.title = supported === "official" ? config.labels.official : config.labels.community;
                badge.setAttribute("aria-label", badge.title);
                const targetRect = target.getBoundingClientRect();
                const rect = img.getBoundingClientRect();
                const [vertical, horizontal] = (config.position || "bottom-right").split("-");
                const y = vertical === "bottom" ? `bottom:${6 + Math.max(0, targetRect.bottom - rect.bottom)}px` : `top:${6 + Math.max(0, rect.top - targetRect.top)}px`;
                const x = horizontal === "left" ? `left:${6 + Math.max(0, rect.left - targetRect.left)}px` : `right:${6 + Math.max(0, targetRect.right - rect.right)}px`;
                badge.style.cssText = `position:absolute;${y};${x};z-index:10;pointer-events:none;border-radius:6px;padding:2px 6px;font-size:11px;font-weight:bold;background:${supported === "official" ? "#28a745" : "#ffc107"};color:${supported === "official" ? "#fff" : "#000"}`;
                target.appendChild(badge);
                entry.badge = badge;
            });
        });
    };
    const scan = () => {
        if (disposed) return;
        scanBundles();
        for (const [tile, id] of attached) {
            if (!tile.isConnected || extractAppId(tile) !== id) {
                attached.delete(tile);
                restore(tile);
            } else if (visibleCards.has(tile) && !tile.querySelector(`.${badgeClass}`)) {
                apply(tile, id);
            }
        }
        const candidates = Array.from(document.querySelectorAll<HTMLElement>('a[href*="/app/"], a[data-ds-appid], .bundle_package_item .tab_item[data-ds-appid]'));
        if (location.pathname.startsWith('/cart/')) {
            document.querySelectorAll<HTMLImageElement>('img[src*="/apps/"]').forEach((img) => { if (img.parentElement && !img.closest('a[href*="/app/"], a[data-ds-appid]')) candidates.push(img.parentElement); });
        }
        candidates.forEach((tile) => {
            if (attached.has(tile)) return;
            if (!getCoverImage(tile) && !tile.querySelector("[data-background-image2x-url]")) return;
            const appId = extractAppId(tile);
            if (!appId) return;
            const rect = tile.getBoundingClientRect();
            if ((rect.width > 0 && rect.width < 70) || (rect.height > 0 && rect.height < 28)) return;
            attached.set(tile, appId);
            visible.observe(tile);
        });
    };
    const observer = new MutationObserver((mutations) => {
        if (mutations.some((mutation) => {
            if (mutation.type === "attributes") {
                const target = mutation.target as Element;
                return !target.classList?.contains(badgeClass);
            }
            return Array.from(mutation.addedNodes).some((node) =>
                node.nodeType === 1 && !(node as Element).classList.contains(badgeClass));
        })) {
            if (scanTimer) clearTimeout(scanTimer);
            scanTimer = setTimeout(scan, 120);
        }
    });
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href", "src", "style", "class", "data-ds-appid"],
    });
    scan();
    page.__localizationTilesCleanup = () => {
        disposed = true;
        controllers.forEach((c) => c.abort());
        controllers.clear();
        if (timer) clearTimeout(timer);
        if (scanTimer) clearTimeout(scanTimer);
        observer.disconnect();
        visible.disconnect();
        attached.forEach((_id, tile) => restore(tile));
        bundleCovers.forEach(({ badge, target }) => {
            badge?.remove();
            if (target.dataset.localizationOriginalPosition !== undefined) {
                target.style.position = target.dataset.localizationOriginalPosition;
                delete target.dataset.localizationOriginalPosition;
            }
        });
        bundleCovers.clear();
        communityPending.forEach((resolve) => resolve(null));
        communityPending.clear();
        delete page.__localizationBundleResult;
        delete page.__localizationTilesCleanup;
    };
}
