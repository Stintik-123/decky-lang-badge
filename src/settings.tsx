// src/settings.tsx
import React, { FC, useState, useEffect, useRef, useCallback } from "react";
import {
    ButtonItem,
    DialogButton,
    DialogButtonProps,
    Focusable,
    GamepadButton,
    GamepadEvent,
    PanelSection,
    PanelSectionRow,
    DropdownItem,
    SliderField,
    ToggleField,
    TextField,
    Navigation,
} from "@decky/ui";
import { t, resolveUiLanguage } from "./translations";
import { useSettings, ThumbnailPosition } from "./hooks/useSettings";
import { usePluginUpdate } from "./hooks/usePluginUpdate";
import { clearBadgeStatusCache } from "./hooks/useBadgeStatus";
import { SUPPORTED_LANGUAGES, TROPHY_LANGUAGE, TargetLanguageSetting, resolveTargetLanguage } from "./languages";
import { isTrophyUnlocked, redeemPromo } from "./promo";
import {
    getCachedLbkStatus,
    getLbkStatus,
    installLbkLauncher,
    reinstallLbkLauncherAndShortcut,
    uninstallLbkFlatpak,
    launchLbkLauncher,
    triggerLbkRefresh,
    LbkStatus,
} from "./hooks/useLbkTranslations";
import Spinner from "./components/Spinner";
import { LinksSection } from "./components/LinksSection";
import { DonateCard } from "./components/DonateCard";

declare const SteamClient: { System?: { OpenInSystemBrowser?: (url: string) => void } } | undefined;
declare const __ADMIN_BUILD__: boolean | undefined;

const IS_ADMIN_BUILD = typeof __ADMIN_BUILD__ !== "undefined" && Boolean(__ADMIN_BUILD__);

type SettingsTab = "general" | "layout" | "info";
const SETTINGS_TABS: SettingsTab[] = ["general", "layout", "info"];
const BUMPER_LEFT = GamepadButton?.BUMPER_LEFT ?? 5;
const BUMPER_RIGHT = GamepadButton?.BUMPER_RIGHT ?? 6;

interface GamepadNavNode {
    TakeFocus?: (focusSource?: number) => void;
    BTakeFocus?: (focusSource?: number, button?: number) => boolean | void;
    BHasFocus?: () => boolean;
    Element?: Element;
    m_element?: Element;
    m_rgChildren?: GamepadNavNode[];
    GetChildren?: () => [GamepadNavNode[], number];
}

type AccessibleFocusableProps = React.ComponentProps<typeof Focusable> & {
    navRef?: React.Ref<GamepadNavNode>;
};
const AccessibleFocusable = Focusable as React.ComponentType<AccessibleFocusableProps>;

type AccessibleDialogButtonProps = DialogButtonProps &
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof DialogButtonProps> & {
        navRef?: React.Ref<GamepadNavNode>;
    };
const AccessibleDialogButton = DialogButton as React.ComponentType<AccessibleDialogButtonProps>;

export const Settings: FC = () => {
    const {
        settings, loading, setTargetLanguage, setBadgeType, setBadgePosition,
        setOffsetX, setOffsetY, setShowOnStore, setStoreOffsetX, setStoreOffsetY,
        setEnableLbkIntegration, setShowOnThumbnails, setThumbnailPosition,
    } = useSettings();

    const topRef = useRef<HTMLDivElement | null>(null);
    const timeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout> | null>>({});
    const focusTimerRef = useRef<{
        raf?: number;
        timeout?: ReturnType<typeof setTimeout>;
        retryTimeout?: ReturnType<typeof setTimeout>;
    }>({});
    const tabListNavRef = useRef<GamepadNavNode | null>(null);
    const tabNavRefs = useRef<Record<SettingsTab, GamepadNavNode | null>>({
        general: null,
        layout: null,
        info: null,
    });
    const [activeTab, setActiveTab] = useState<SettingsTab>("general");
    const [trophyUnlocked, setTrophyUnlocked] = useState(isTrophyUnlocked);
    const [promoCode, setPromoCode] = useState("");
    const [promoMessage, setPromoMessage] = useState("");
    const [promoLoading, setPromoLoading] = useState(false);
    const [offsets, setOffsets] = useState(() => ({
        x: settings.offsetX,
        y: settings.offsetY,
        sx: settings.storeOffsetX,
        sy: settings.storeOffsetY,
    }));
    const [lbkStatus, setLbkStatus] = useState<LbkStatus | null>(() => getCachedLbkStatus());
    const [installingLbk, setInstallingLbk] = useState(false);
    const [reinstallingLbk, setReinstallingLbk] = useState(false);
    const [uninstallingFlatpak, setUninstallingFlatpak] = useState(false);
    const [lbkInstallMsg, setLbkInstallMsg] = useState<{ text: string; isError: boolean } | null>(null);
    const { updateAvailable } = usePluginUpdate(true);

    const resetScrollToTop = useCallback(() => {
        try {
            let el: HTMLElement | null = topRef.current?.parentElement ?? null;
            while (el) {
                if (el.scrollTop > 0) {
                    el.scrollTop = 0;
                }
                el = el.parentElement;
            }
        } catch {
            // ignore
        }
    }, []);

    const resolveTabNode = useCallback((targetTab: SettingsTab): GamepadNavNode | null => {
        if (tabNavRefs.current[targetTab]) {
            return tabNavRefs.current[targetTab];
        }
        const listNode = tabListNavRef.current;
        if (!listNode) return null;
        const children = listNode.GetChildren?.()?.[0] ?? listNode.m_rgChildren;
        if (!Array.isArray(children) || children.length === 0) return null;
        const targetId = `settings-tab-${targetTab}`;
        const byId = children.find((child) => (child?.Element ?? child?.m_element)?.id === targetId);
        if (byId) return byId;
        return children[SETTINGS_TABS.indexOf(targetTab)] ?? null;
    }, []);

    const applyGamepadFocus = useCallback((targetTab: SettingsTab) => {
        try {
            const node = resolveTabNode(targetTab);
            if (node?.BHasFocus?.()) {
                return;
            }
            if (typeof node?.TakeFocus === "function") {
                node.TakeFocus(0);
            } else if (typeof node?.BTakeFocus === "function") {
                node.BTakeFocus(0);
            }
            const btn = document.getElementById(`settings-tab-${targetTab}`) as HTMLElement | null;
            btn?.focus?.();
        } catch {
            // ignore
        }
    }, [resolveTabNode]);

    const focusTabButton = useCallback((tab: SettingsTab) => {
        try {
            if (focusTimerRef.current.raf && typeof cancelAnimationFrame === "function") {
                cancelAnimationFrame(focusTimerRef.current.raf);
            }
            if (focusTimerRef.current.timeout) {
                clearTimeout(focusTimerRef.current.timeout);
            }
            if (focusTimerRef.current.retryTimeout) {
                clearTimeout(focusTimerRef.current.retryTimeout);
            }
            const runFocus = () => {
                applyGamepadFocus(tab);
            };
            if (typeof requestAnimationFrame === "function") {
                focusTimerRef.current.raf = requestAnimationFrame(runFocus);
            } else {
                focusTimerRef.current.timeout = setTimeout(runFocus, 0);
            }
            focusTimerRef.current.retryTimeout = setTimeout(() => {
                focusTimerRef.current.retryTimeout = undefined;
                if (!resolveTabNode(tab)?.BHasFocus?.()) {
                    applyGamepadFocus(tab);
                }
            }, 35);
        } catch {
            // ignore
        }
    }, [applyGamepadFocus, resolveTabNode]);

    // Ensure QAM panel always opens at the top instead of inheriting the plugin-list scroll offset
    useEffect(() => {
        resetScrollToTop();
        const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame(resetScrollToTop) : 0;
        const t1 = setTimeout(resetScrollToTop, 60);
        const t2 = setTimeout(resetScrollToTop, 180);

        return () => {
            if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf);
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [resetScrollToTop]);

    useEffect(() => {
        let cancelled = false;
        getLbkStatus().then((status) => {
            if (!cancelled) setLbkStatus(status);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    // Sync local slider offsets with saved settings when no debounce timer is active
    useEffect(() => {
        const hasPending = Object.values(timeoutsRef.current).some(Boolean);
        if (!hasPending) {
            setOffsets({
                x: settings.offsetX,
                y: settings.offsetY,
                sx: settings.storeOffsetX,
                sy: settings.storeOffsetY,
            });
        }
    }, [settings.offsetX, settings.offsetY, settings.storeOffsetX, settings.storeOffsetY]);

    // Cleanup active slider debounce and focus timers on unmount
    useEffect(() => {
        return () => {
            Object.values(timeoutsRef.current).forEach((timer) => {
                if (timer) clearTimeout(timer);
            });
            timeoutsRef.current = {};
            if (focusTimerRef.current.raf && typeof cancelAnimationFrame === "function") {
                cancelAnimationFrame(focusTimerRef.current.raf);
            }
            if (focusTimerRef.current.timeout) {
                clearTimeout(focusTimerRef.current.timeout);
            }
            if (focusTimerRef.current.retryTimeout) {
                clearTimeout(focusTimerRef.current.retryTimeout);
            }
        };
    }, []);

    const selectTab = useCallback((nextTab: SettingsTab, shouldFocus = false) => {
        setActiveTab(nextTab);
        resetScrollToTop();
        if (shouldFocus) {
            focusTabButton(nextTab);
        }
    }, [resetScrollToTop, focusTabButton]);

    const stepTab = useCallback((delta: -1 | 1) => {
        setActiveTab((prev) => {
            const idx = SETTINGS_TABS.indexOf(prev);
            const next = SETTINGS_TABS[(idx + delta + SETTINGS_TABS.length) % SETTINGS_TABS.length];
            resetScrollToTop();
            focusTabButton(next);
            return next;
        });
    }, [resetScrollToTop, focusTabButton]);

    const handleRootButtonDown = useCallback((evt: GamepadEvent) => {
        const button = evt?.detail?.button;
        if (button === BUMPER_LEFT) {
            evt.preventDefault?.();
            evt.stopPropagation?.();
            stepTab(-1);
        } else if (button === BUMPER_RIGHT) {
            evt.preventDefault?.();
            evt.stopPropagation?.();
            stepTab(1);
        }
    }, [stepTab]);

    const handleRootKeyDown = useCallback((evt: React.KeyboardEvent<HTMLDivElement>) => {
        const target = evt.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
            return;
        }
        if (evt.key === "[" || evt.key === "PageUp") {
            evt.preventDefault();
            stepTab(-1);
        } else if (evt.key === "]" || evt.key === "PageDown") {
            evt.preventDefault();
            stepTab(1);
        }
    }, [stepTab]);

    const handleTabKeyDown = useCallback((evt: React.KeyboardEvent<HTMLButtonElement>) => {
        if (evt.key === "ArrowLeft") {
            evt.preventDefault();
            stepTab(-1);
        } else if (evt.key === "ArrowRight") {
            evt.preventDefault();
            stepTab(1);
        } else if (evt.key === "Home") {
            evt.preventDefault();
            selectTab("general", true);
        } else if (evt.key === "End") {
            evt.preventDefault();
            selectTab("info", true);
        }
    }, [stepTab, selectTab]);

    const resolvedTargetLang = resolveTargetLanguage(settings.targetLanguage);
    const isUkrainianTarget = Boolean(resolvedTargetLang.hasUkrainianCommunity);
    const lang = resolveUiLanguage(settings.targetLanguage, resolvedTargetLang);

    const openUrl = (url: string) => {
        if (Navigation && typeof Navigation.NavigateToExternalWeb === "function") {
            Navigation.NavigateToExternalWeb(url);
        } else if (typeof SteamClient !== "undefined" && SteamClient.System?.OpenInSystemBrowser) {
            SteamClient.System.OpenInSystemBrowser(url);
        } else if (typeof window !== "undefined") {
            window.open(url, "_blank");
        }
    };

    const debouncedSet = (key: string, value: number, persister: (v: number) => void) => {
        setOffsets((prev) => ({ ...prev, [key]: value }));
        const prevTimer = timeoutsRef.current[key];
        if (prevTimer) clearTimeout(prevTimer);
        timeoutsRef.current[key] = setTimeout(() => {
            timeoutsRef.current[key] = null;
            persister(value);
        }, 300);
    };

    const languageOptions: { data: number; label: string; value: TargetLanguageSetting }[] = [
        { data: 0, label: t("target_language_auto", lang), value: "auto" },
        ...[...SUPPORTED_LANGUAGES, ...(trophyUnlocked ? [TROPHY_LANGUAGE] : [])].map((l, idx) => ({
            data: idx + 1,
            label: `${l.flag} ${l.nativeName}`,
            value: l.code as TargetLanguageSetting,
        })),
    ];

    const typeOptions = [
        { data: 0, label: t("type_default", lang), value: "default" as const },
        { data: 1, label: t("type_full", lang), value: "full" as const },
    ];
    const posOptions = [
        { data: 0, label: t("top_left", lang), value: "top-left" as const },
        { data: 1, label: t("top_right", lang), value: "top-right" as const },
    ];
    const thumbPosOptions: { data: number; label: string; value: ThumbnailPosition }[] = [
        { data: 0, label: t("top_left", lang), value: "top-left" },
        { data: 1, label: t("top_right", lang), value: "top-right" },
        { data: 2, label: t("bottom_left", lang), value: "bottom-left" },
        { data: 3, label: t("bottom_right", lang), value: "bottom-right" },
    ];

    const handleInstallLbk = async () => {
        setInstallingLbk(true);
        setLbkInstallMsg(null);
        const res = await installLbkLauncher();
        setInstallingLbk(false);
        if (res.success) {
            if (res.status) setLbkStatus(res.status);
            else getLbkStatus().then(setLbkStatus);
            setLbkInstallMsg({ text: t("lbk_install_launcher_success", lang), isError: false });
        } else {
            setLbkInstallMsg({
                text: `${t("lbk_install_launcher_failed", lang)}${res.error ? `: ${res.error}` : ""}`,
                isError: true,
            });
        }
    };

    const handleReinstallLbk = async () => {
        setReinstallingLbk(true);
        setLbkInstallMsg(null);
        const res = await reinstallLbkLauncherAndShortcut();
        setReinstallingLbk(false);
        if (res.success) {
            if (res.status) setLbkStatus(res.status);
            else getLbkStatus().then(setLbkStatus);
            setLbkInstallMsg({ text: t("lbk_reinstall_launcher_success", lang), isError: false });
        } else {
            setLbkInstallMsg({
                text: `${t("lbk_reinstall_launcher_failed", lang)}${res.error ? `: ${res.error}` : ""}`,
                isError: true,
            });
        }
    };

    const handleUninstallFlatpak = async () => {
        setUninstallingFlatpak(true);
        setLbkInstallMsg(null);
        const res = await uninstallLbkFlatpak();
        setUninstallingFlatpak(false);
        if (res.success) {
            if (res.status) setLbkStatus(res.status);
            else getLbkStatus().then(setLbkStatus);
            setLbkInstallMsg({ text: t("lbk_uninstall_flatpak_success", lang), isError: false });
        } else {
            if (res.status) setLbkStatus(res.status);
            setLbkInstallMsg({
                text: `${t("lbk_uninstall_flatpak_failed", lang)}${res.error ? `: ${res.error}` : ""}`,
                isError: true,
            });
        }
    };

    const handleLaunchLbk = async () => {
        setLbkInstallMsg(null);
        const res = await launchLbkLauncher();
        if (res.success) {
            setLbkInstallMsg({ text: t("lbk_launched", lang), isError: false });
        } else {
            setLbkInstallMsg({
                text: `${t("lbk_launch_failed", lang)}${res.error ? `: ${res.error}` : ""}`,
                isError: true,
            });
        }
    };

    const handleRefreshLbk = async () => {
        setLbkInstallMsg(null);
        clearBadgeStatusCache();
        triggerLbkRefresh();
        const status = await getLbkStatus();
        setLbkStatus(status);
        setLbkInstallMsg({ text: t("lbk_refresh_done", lang), isError: false });
    };

    const tabButtonStyle = (tab: SettingsTab): React.CSSProperties => ({
        flex: 1,
        minWidth: 0,
        minHeight: "30px",
        padding: "5px 3px",
        fontSize: "11px",
        fontWeight: 700,
        borderRadius: "6px",
        background: activeTab === tab ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.06)",
        color: activeTab === tab ? "#ffffff" : "rgba(255,255,255,0.72)",
        border: activeTab === tab ? "1px solid rgba(255,255,255,0.35)" : "1px solid transparent",
        textAlign: "center",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
    });

    const bumperBadgeStyle: React.CSSProperties = {
        flex: "0 0 auto",
        padding: "3px 5px",
        fontSize: "10px",
        fontWeight: 700,
        borderRadius: "4px",
        background: "rgba(255,255,255,0.12)",
        border: "1px solid rgba(255,255,255,0.22)",
        color: "rgba(255,255,255,0.85)",
        lineHeight: 1.1,
        cursor: "pointer",
        userSelect: "none",
    };

    if (loading) {
        return (
            <>
                <div ref={topRef} style={{ height: 0, width: 0, overflow: "hidden" }} />
                <PanelSection title={t("settings_title", lang)}>
                    <PanelSectionRow>
                        <div style={{ display: "flex", justifyContent: "center", padding: 20, width: "100%" }}>
                            <Spinner />
                        </div>
                    </PanelSectionRow>
                </PanelSection>
            </>
        );
    }

    return (
        <Focusable
            onButtonDown={handleRootButtonDown}
            onKeyDown={handleRootKeyDown}
            style={{ width: "100%" }}
        >
            <style>{`
                .dlb-focus-btn.gpfocus,
                .dlb-focus-btn:focus-visible {
                    outline: 2px solid #ffffff !important;
                    outline-offset: 2px !important;
                    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.35) !important;
                }
            `}</style>
            <div ref={topRef} style={{ height: 0, width: 0, overflow: "hidden" }} />

            {/* Compact Tab Bar (L1/R1 + D-pad navigation, avoids long vertical scrolling in QAM) */}
            <PanelSection>
                <PanelSectionRow>
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "4px",
                            width: "100%",
                            paddingBottom: "4px",
                        }}
                    >
                        <span
                            data-testid="tab-bumper-left"
                            aria-hidden="true"
                            onClick={() => stepTab(-1)}
                            style={bumperBadgeStyle}
                        >
                            L1
                        </span>
                        <AccessibleFocusable
                            navRef={tabListNavRef}
                            role="tablist"
                            aria-label={t("settings_title", lang)}
                            flow-children="row"
                            style={{ display: "flex", gap: "4px", flex: 1, minWidth: 0 }}
                        >
                            <AccessibleDialogButton
                                navRef={(node) => {
                                    tabNavRefs.current.general = node;
                                }}
                                id="settings-tab-general"
                                role="tab"
                                aria-selected={activeTab === "general"}
                                aria-controls="settings-tabpanel-general"
                                tabIndex={0}
                                className="dlb-focus-btn"
                                style={tabButtonStyle("general")}
                                onKeyDown={handleTabKeyDown}
                                onClick={() => selectTab("general", false)}
                            >
                                {t("tab_general", lang)}
                            </AccessibleDialogButton>
                            <AccessibleDialogButton
                                navRef={(node) => {
                                    tabNavRefs.current.layout = node;
                                }}
                                id="settings-tab-layout"
                                role="tab"
                                aria-selected={activeTab === "layout"}
                                aria-controls="settings-tabpanel-layout"
                                tabIndex={0}
                                className="dlb-focus-btn"
                                style={tabButtonStyle("layout")}
                                onKeyDown={handleTabKeyDown}
                                onClick={() => selectTab("layout", false)}
                            >
                                {t("tab_layout", lang)}
                            </AccessibleDialogButton>
                            <AccessibleDialogButton
                                navRef={(node) => {
                                    tabNavRefs.current.info = node;
                                }}
                                id="settings-tab-info"
                                role="tab"
                                aria-selected={activeTab === "info"}
                                aria-controls="settings-tabpanel-info"
                                tabIndex={0}
                                className="dlb-focus-btn"
                                style={{ ...tabButtonStyle("info"), position: "relative" }}
                                onKeyDown={handleTabKeyDown}
                                onClick={() => selectTab("info", false)}
                            >
                                {t("tab_info", lang)}
                                {updateAvailable && (
                                    <span
                                        data-testid="info-tab-update-dot"
                                        aria-hidden="true"
                                        style={{
                                            position: "absolute",
                                            top: "4px",
                                            right: "5px",
                                            width: "7px",
                                            height: "7px",
                                            borderRadius: "50%",
                                            background: "#facc15",
                                        }}
                                    />
                                )}
                            </AccessibleDialogButton>
                        </AccessibleFocusable>
                        <span
                            data-testid="tab-bumper-right"
                            aria-hidden="true"
                            onClick={() => stepTab(1)}
                            style={bumperBadgeStyle}
                        >
                            R1
                        </span>
                    </div>
                </PanelSectionRow>
            </PanelSection>

            {/* Tab 1: General + LBK (when Ukrainian) */}
            {activeTab === "general" && (
                <div role="tabpanel" id="settings-tabpanel-general" aria-labelledby="settings-tab-general">
                    <PanelSection title={`${resolvedTargetLang.flag} ${t("tab_general", lang)}`}>
                    <PanelSectionRow>
                        <DropdownItem
                            label={t("target_language", lang)}
                            description={
                                settings.targetLanguage === "auto" || !settings.targetLanguage
                                    ? `${t("target_language_active", lang)}: ${resolvedTargetLang.flag} ${resolvedTargetLang.nativeName}`
                                    : undefined
                            }
                            rgOptions={languageOptions}
                            selectedOption={Math.max(
                                0,
                                languageOptions.findIndex((o) => o.value === (settings.targetLanguage || "auto"))
                            )}
                            onChange={(n: any) => {
                                const picked = languageOptions.find((o) => o.data === n.data);
                                if (picked) setTargetLanguage(picked.value);
                            }}
                        />
                    </PanelSectionRow>

                    <PanelSectionRow>
                        <DropdownItem
                            label={t("badge_type", lang)}
                            rgOptions={typeOptions}
                            selectedOption={typeOptions.findIndex((o) => o.value === settings.badgeType)}
                            onChange={(n: any) => setBadgeType(typeOptions.find((o) => o.data === n.data)!.value)}
                        />
                    </PanelSectionRow>

                    <PanelSectionRow>
                        <ToggleField
                            label={t("show_on_thumbnails", lang)}
                            checked={settings.showOnThumbnails !== false}
                            onChange={setShowOnThumbnails}
                        />
                    </PanelSectionRow>

                    <PanelSectionRow>
                        <ToggleField
                            label={t("show_on_store", lang)}
                            checked={settings.showOnStore}
                            onChange={setShowOnStore}
                        />
                    </PanelSectionRow>

                    {isUkrainianTarget && (() => {
                        const isLbkEnabled = settings.enableLbkIntegration !== false;
                        return (
                        <>
                            <PanelSectionRow>
                                <ToggleField
                                    label={t("lbk_integration", lang)}
                                    description={
                                        isLbkEnabled && lbkStatus
                                            ? lbkStatus.installed
                                                ? `${t("lbk_status_found", lang)}${lbkStatus.launch_method ? ` (${lbkStatus.launch_method})` : ""}`
                                                : t(lbkStatus.db_found ? "lbk_launcher_missing_data_saved" : "lbk_launcher_missing", lang)
                                            : undefined
                                    }
                                    checked={isLbkEnabled}
                                    onChange={(enabled) => {
                                        setEnableLbkIntegration(enabled);
                                        if (enabled) {
                                            triggerLbkRefresh();
                                            void getLbkStatus().then(setLbkStatus);
                                        }
                                    }}
                                />
                            </PanelSectionRow>

                            {isLbkEnabled && lbkStatus && !lbkStatus.installed && (
                                <PanelSectionRow>
                                    <ButtonItem
                                        layout="below"
                                        disabled={installingLbk || reinstallingLbk || uninstallingFlatpak}
                                        onClick={handleInstallLbk}
                                    >
                                        {installingLbk ? t("lbk_installing_launcher", lang) : t("lbk_install_launcher", lang)}
                                    </ButtonItem>
                                </PanelSectionRow>
                            )}

                            {isLbkEnabled && lbkStatus && lbkStatus.installed && (
                                <>
                                    <PanelSectionRow>
                                        <ButtonItem
                                            layout="below"
                                            disabled={installingLbk || reinstallingLbk || uninstallingFlatpak}
                                            onClick={handleLaunchLbk}
                                        >
                                            {t("lbk_open_launcher", lang)}
                                        </ButtonItem>
                                    </PanelSectionRow>
                                    <PanelSectionRow>
                                        <ButtonItem
                                            layout="below"
                                            disabled={installingLbk || reinstallingLbk || uninstallingFlatpak}
                                            onClick={handleReinstallLbk}
                                        >
                                            {reinstallingLbk ? t("lbk_reinstalling_launcher", lang) : t("lbk_reinstall_launcher", lang)}
                                        </ButtonItem>
                                    </PanelSectionRow>
                                    <PanelSectionRow>
                                        <ButtonItem
                                            layout="below"
                                            disabled={installingLbk || reinstallingLbk || uninstallingFlatpak}
                                            onClick={handleRefreshLbk}
                                        >
                                            {t("lbk_refresh_catalog", lang)}
                                        </ButtonItem>
                                    </PanelSectionRow>
                                </>
                            )}

                            {isLbkEnabled && lbkStatus && lbkStatus.flatpak_installed && (
                                <PanelSectionRow>
                                    <ButtonItem
                                        layout="below"
                                        disabled={installingLbk || reinstallingLbk || uninstallingFlatpak}
                                        onClick={handleUninstallFlatpak}
                                    >
                                        {uninstallingFlatpak ? t("lbk_uninstalling_flatpak", lang) : t("lbk_uninstall_flatpak", lang)}
                                    </ButtonItem>
                                </PanelSectionRow>
                            )}

                            {isLbkEnabled && lbkInstallMsg && (
                                <PanelSectionRow>
                                    <div
                                        role="status"
                                        aria-live="polite"
                                        style={{
                                            fontSize: "12px",
                                            fontWeight: 700,
                                            textAlign: "center",
                                            width: "100%",
                                            color: lbkInstallMsg.isError ? "#f87171" : "#4ade80",
                                        }}
                                    >
                                        {lbkInstallMsg.text}
                                    </div>
                                </PanelSectionRow>
                            )}
                        </>
                        );
                    })()}
                    </PanelSection>
                </div>
            )}

            {/* Tab 2: Layout & Positioning */}
            {activeTab === "layout" && (
                <div role="tabpanel" id="settings-tabpanel-layout" aria-labelledby="settings-tab-layout">
                    <PanelSection title={t("tab_layout", lang)}>
                    <PanelSectionRow>
                        <DropdownItem
                            label={t("badge_position", lang)}
                            rgOptions={posOptions}
                            selectedOption={posOptions.findIndex((o) => o.value === settings.badgePosition)}
                            onChange={(n: any) => setBadgePosition(posOptions.find((o) => o.data === n.data)!.value)}
                        />
                    </PanelSectionRow>

                    <PanelSectionRow>
                        <SliderField
                            label={t("x_offset", lang)}
                            value={offsets.x}
                            min={0}
                            max={300}
                            onChange={(v) => debouncedSet("x", v, setOffsetX)}
                            showValue
                        />
                    </PanelSectionRow>
                    <PanelSectionRow>
                        <SliderField
                            label={t("y_offset", lang)}
                            value={offsets.y}
                            min={0}
                            max={300}
                            onChange={(v) => debouncedSet("y", v, setOffsetY)}
                            showValue
                        />
                    </PanelSectionRow>

                    {settings.showOnThumbnails !== false && (
                        <PanelSectionRow>
                            <DropdownItem
                                label={t("thumbnail_position", lang)}
                                rgOptions={thumbPosOptions}
                                selectedOption={Math.max(
                                    0,
                                    thumbPosOptions.findIndex((o) => o.value === (settings.thumbnailPosition || "top-right"))
                                )}
                                onChange={(n: any) =>
                                    setThumbnailPosition(thumbPosOptions.find((o) => o.data === n.data)!.value)
                                }
                            />
                        </PanelSectionRow>
                    )}

                    {settings.showOnStore && (
                        <>
                            <PanelSectionRow>
                                <SliderField
                                    label={t("store_x_offset", lang)}
                                    value={offsets.sx}
                                    min={-200}
                                    max={200}
                                    onChange={(v) => debouncedSet("sx", v, setStoreOffsetX)}
                                    showValue
                                />
                            </PanelSectionRow>
                            <PanelSectionRow>
                                <SliderField
                                    label={t("store_y_offset", lang)}
                                    value={offsets.sy}
                                    min={-200}
                                    max={200}
                                    onChange={(v) => debouncedSet("sy", v, setStoreOffsetY)}
                                    showValue
                                />
                            </PanelSectionRow>
                        </>
                    )}
                    </PanelSection>
                </div>
            )}

            {/* Tab 3: Info, Guides, Credits & Version */}
            {activeTab === "info" && (
                <div role="tabpanel" id="settings-tabpanel-info" aria-labelledby="settings-tab-info">
                    <PanelSection title={t("promo_code", lang)}>
                        {trophyUnlocked ? <PanelSectionRow><span role="status">✓ {t("promo_success", lang)}</span></PanelSectionRow> : <>
                        <PanelSectionRow><div>{t("promo_trophy_help", lang)}</div></PanelSectionRow>
                        <PanelSectionRow><ButtonItem layout="below" bottomSeparator="none" onClick={() => openUrl("https://x.com/yataktyni")}>{t("promo_contact", lang)}</ButtonItem></PanelSectionRow>
                        <PanelSectionRow><TextField label={t("promo_code", lang)} value={promoCode} onChange={(event) => setPromoCode(event.target.value)} /></PanelSectionRow>
                        <PanelSectionRow><ButtonItem layout="below" bottomSeparator="none" disabled={promoLoading || !promoCode.trim()} onClick={async () => {
                            setPromoLoading(true);
                            try {
                                const success = await redeemPromo(promoCode);
                                setPromoMessage(t(success ? "promo_success" : "promo_failed", lang));
                                if (success) { setTrophyUnlocked(true); setPromoCode(""); }
                            } catch { setPromoMessage(t("promo_failed", lang)); }
                            finally { setPromoLoading(false); }
                        }}>{t("promo_activate", lang)}</ButtonItem></PanelSectionRow>
                        {promoMessage && <PanelSectionRow><span role="status" aria-live="polite">{promoMessage}</span></PanelSectionRow>}
                        </>}
                    </PanelSection>
                    <LinksSection lang={lang} openUrl={openUrl} targetLang={resolvedTargetLang} />
                </div>
            )}

            {/* Support / Donate card is always visible on every tab */}
            <DonateCard lang={lang} openUrl={openUrl} />
        </Focusable>
    );
};
