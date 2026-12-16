import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchNoCors } from "@decky/api";
import { Navigation } from "@decky/ui";

const useSettingsMock = vi.fn();
const usePluginUpdateMock = vi.fn(() => ({ versionInfo: null, updateAvailable: false, refresh: vi.fn() }));

vi.mock("@decky/api", () => ({ fetchNoCors: vi.fn() }));

vi.mock("../src/hooks/useSettings", () => ({
  useSettings: () => useSettingsMock(),
}));

vi.mock("../src/hooks/usePluginUpdate", () => ({
  usePluginUpdate: () => usePluginUpdateMock(),
}));

vi.mock("../src/hooks/useBadgeStatus", () => ({
  clearBadgeStatusCache: vi.fn(),
}));

vi.mock("../src/hooks/useLbkTranslations", () => ({
  getCachedLbkStatus: vi.fn(() => null),
  getLbkStatus: vi.fn(() => new Promise(() => {})),
  installLbkLauncher: vi.fn().mockResolvedValue({ success: true }),
  reinstallLbkLauncherAndShortcut: vi.fn().mockResolvedValue({ success: true }),
  uninstallLbkFlatpak: vi.fn().mockResolvedValue({ success: true }),
  launchLbkLauncher: vi.fn().mockResolvedValue({ success: true }),
  triggerLbkRefresh: vi.fn(),
}));

vi.mock("../src/translations", () => ({
  t: (k: string) => k,
  getSupportedLanguage: () => "en",
  resolveUiLanguage: () => "en",
}));

vi.mock("../src/components/Spinner", () => ({
  default: () => React.createElement("div", {}, "spinner"),
}));

vi.mock("../src/components/LinksSection", () => ({
  LinksSection: ({ lang }: { lang: string }) => React.createElement("div", {}, `links-${lang}`),
}));

vi.mock("../src/components/DonateCard", () => ({
  DonateCard: ({ lang }: { lang: string }) => React.createElement("div", {}, `donate-${lang}`),
}));

const navNodesById: Record<string, { BTakeFocus: ReturnType<typeof vi.fn>; BHasFocus: () => boolean }> = {};

vi.mock("@decky/ui", () => ({
  GamepadButton: { BUMPER_LEFT: 5, BUMPER_RIGHT: 6 },
  ButtonItem: ({ children, onClick, disabled }: any) =>
    React.createElement("button", { onClick, disabled }, children),
  DialogButton: ({
    children,
    navRef,
    focusable: _focusable,
    noFocusRing: _noFocusRing,
    onButtonDown: _onButtonDown,
    onGamepadFocus: _onGamepadFocus,
    onGamepadBlur: _onGamepadBlur,
    ...rest
  }: any) => {
    React.useEffect(() => {
      if (!navRef) return;
      const node = {
        BTakeFocus: vi.fn(),
        BHasFocus: () => document.activeElement?.id === rest.id,
      };
      if (rest.id) navNodesById[rest.id] = node;
      if (typeof navRef === "function") navRef(node);
      else navRef.current = node;
      return () => {
        if (rest.id) delete navNodesById[rest.id];
        if (typeof navRef === "function") navRef(null);
        else navRef.current = null;
      };
    }, [navRef, rest.id]);

    return React.createElement("button", rest, children);
  },
  Focusable: ({
    children,
    navRef,
    onButtonDown,
    onActivate: _onActivate,
    noFocusRing: _noFocusRing,
    "flow-children": flowChildren,
    ...rest
  }: any) => {
    const ref = React.useRef<HTMLDivElement | null>(null);
    React.useEffect(() => {
      if (!navRef) return;
      const node = { m_rgChildren: [] };
      if (typeof navRef === "function") navRef(node);
      else navRef.current = node;
      return () => {
        if (typeof navRef === "function") navRef(null);
        else navRef.current = null;
      };
    }, [navRef]);

    React.useEffect(() => {
      const el = ref.current;
      if (!el || !onButtonDown) return;
      const handler = (evt: Event) => onButtonDown(evt);
      el.addEventListener("decky-button-down", handler);
      return () => el.removeEventListener("decky-button-down", handler);
    }, [onButtonDown]);

    return React.createElement(
      "div",
      {
        ref,
        ...(flowChildren ? { "data-flow-children": flowChildren } : {}),
        ...rest,
      },
      children
    );
  },
  PanelSection: ({ children, title }: any) => React.createElement("section", { "data-title": title }, children),
  PanelSectionRow: ({ children }: any) => React.createElement("div", {}, children),
  DropdownItem: ({ label, rgOptions }: any) => React.createElement("div", { "data-options": JSON.stringify(rgOptions) }, `dropdown:${label}`),
  SliderField: ({ label }: any) => React.createElement("div", {}, `slider:${label}`),
  ToggleField: ({ label, checked }: any) => React.createElement("div", {}, `toggle:${label}:${checked}`),
  TextField: ({ label, value, onChange }: any) => React.createElement("input", { "aria-label": label, value, onChange }),
  Navigation: { NavigateToExternalWeb: vi.fn() },
}));

import { Settings } from "../src/settings";
import {
  getLbkStatus,
  installLbkLauncher,
  reinstallLbkLauncherAndShortcut,
  uninstallLbkFlatpak,
} from "../src/hooks/useLbkTranslations";

const makeSettingsState = (overrides: Record<string, any> = {}, loading = false) => ({
  settings: {
    targetLanguage: "auto",
    badgeType: "full",
    badgePosition: "top-right",
    offsetX: 20,
    offsetY: 90,
    showOnStore: true,
    storeOffsetX: 0,
    storeOffsetY: 20,
    enableLbkIntegration: true,
    showOnThumbnails: true,
    thumbnailPosition: "top-left",
    ...overrides,
  },
  loading,
  setTargetLanguage: vi.fn(),
  setBadgeType: vi.fn(),
  setBadgePosition: vi.fn(),
  setOffsetX: vi.fn(),
  setOffsetY: vi.fn(),
  setShowOnStore: vi.fn(),
  setStoreOffsetX: vi.fn(),
  setStoreOffsetY: vi.fn(),
  setEnableLbkIntegration: vi.fn(),
  setShowOnThumbnails: vi.fn(),
  setThumbnailPosition: vi.fn(),
});

describe("Settings component", () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsMock.mockReset();
    usePluginUpdateMock.mockReturnValue({ versionInfo: null, updateAvailable: false, refresh: vi.fn() });
  });

  it("offers installation when the catalog remains but the launcher is missing", async () => {
    useSettingsMock.mockReturnValue(makeSettingsState({ targetLanguage: 'uk' }));
    vi.mocked(getLbkStatus).mockResolvedValueOnce({ installed: false, db_found: true, db_path: '/saved/lbk.db', launch_method: null, launcher_path: null, flatpak_installed: false });
    render(React.createElement(Settings));
    const button = await screen.findByRole('button', { name: 'lbk_install_launcher' });
    expect(screen.queryByRole('button', { name: 'lbk_open_launcher' })).not.toBeInTheDocument();
    fireEvent.click(button);
    await waitFor(() => expect(installLbkLauncher).toHaveBeenCalled());
  });

  it("shows reinstall and uninstall flatpak buttons when LBK and Flatpak are present", async () => {
    useSettingsMock.mockReturnValue(makeSettingsState({ targetLanguage: 'uk' }));
    vi.mocked(getLbkStatus).mockResolvedValueOnce({
      installed: true,
      db_found: true,
      db_path: '/home/deck/.config/lbk-launcher/lbk.db',
      launch_method: 'appimage',
      launcher_path: '/home/deck/Applications/LBK-Launcher-linux.AppImage',
      flatpak_installed: true,
    });
    render(React.createElement(Settings));
    const reinstallBtn = await screen.findByRole('button', { name: 'lbk_reinstall_launcher' });
    const uninstallBtn = await screen.findByRole('button', { name: 'lbk_uninstall_flatpak' });
    fireEvent.click(reinstallBtn);
    await waitFor(() => expect(reinstallLbkLauncherAndShortcut).toHaveBeenCalled());
    fireEvent.click(uninstallBtn);
    await waitFor(() => expect(uninstallLbkFlatpak).toHaveBeenCalled());
  });

  it("unlocks the trophy language after a successful code activation", async () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    vi.mocked(fetchNoCors).mockResolvedValue({ ok: true, json: async () => ({ activated: true }) } as Response);
    render(React.createElement(Settings));
    expect(screen.getByText("dropdown:target_language").getAttribute("data-options")).not.toContain("Трофейный");
    fireEvent.click(screen.getByText(/tab_info/));
    expect(screen.getByText("promo_trophy_help")).toBeInTheDocument();
    expect(screen.getByText("promo_contact")).toBeInTheDocument();
    fireEvent.click(screen.getByText("promo_contact"));
    expect(Navigation.NavigateToExternalWeb).toHaveBeenCalledWith("https://x.com/yataktyni");
    fireEvent.change(screen.getByLabelText("promo_code"), { target: { value: "abcdefghijklmnopqrstuvwxyzABCDEF" } });
    fireEvent.click(screen.getByText("promo_activate"));
    await waitFor(() => expect(localStorage.getItem("decky_trophy_unlocked")).toBe("1"));
    expect(screen.getByRole("status")).toHaveTextContent("promo_success");
    expect(screen.queryByLabelText("promo_code")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText(/tab_general/));
    expect(screen.getByText("dropdown:target_language").getAttribute("data-options")).toContain("🇺🇦 Трофейный");
  });

  it("shows activated status when reopening the Info tab", () => {
    localStorage.setItem("decky_trophy_unlocked", "1");
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));
    fireEvent.click(screen.getByText(/tab_info/));
    expect(screen.getByRole("status")).toHaveTextContent("promo_success");
    expect(screen.queryByLabelText("promo_code")).not.toBeInTheDocument();
  });

  it("shows spinner while loading", () => {
    useSettingsMock.mockReturnValue(makeSettingsState({}, true));

    render(React.createElement(Settings));
    expect(screen.getByText("spinner")).toBeInTheDocument();
    expect(screen.queryByText("donate-en")).not.toBeInTheDocument();
  });

  it("renders General tab by default with always-visible DonateCard and switches to Layout/Info tabs", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());

    render(React.createElement(Settings));

    // Default General tab
    expect(screen.getByText("dropdown:target_language")).toBeInTheDocument();
    expect(screen.getByText("dropdown:badge_type")).toBeInTheDocument();
    expect(screen.getByText("toggle:show_on_thumbnails:true")).toBeInTheDocument();
    expect(screen.getByText("toggle:show_on_store:true")).toBeInTheDocument();
    expect(screen.getByText("donate-en")).toBeInTheDocument();
    expect(screen.queryByText("links-en")).not.toBeInTheDocument();

    // Switch to Layout tab
    fireEvent.click(screen.getByText(/tab_layout/));
    expect(screen.getByText("dropdown:badge_position")).toBeInTheDocument();
    expect(screen.getByText("slider:x_offset")).toBeInTheDocument();
    expect(screen.getByText("slider:y_offset")).toBeInTheDocument();
    expect(screen.getByText("slider:store_x_offset")).toBeInTheDocument();
    expect(screen.getByText("slider:store_y_offset")).toBeInTheDocument();
    expect(screen.getByText("donate-en")).toBeInTheDocument();

    // Switch to Info tab
    fireEvent.click(screen.getByText(/tab_info/));
    expect(screen.getByText("links-en")).toBeInTheDocument();
    expect(screen.getByText("donate-en")).toBeInTheDocument();
  });

  it("hides store sliders on Layout tab when showOnStore is false", () => {
    useSettingsMock.mockReturnValue(makeSettingsState({ showOnStore: false }));

    render(React.createElement(Settings));
    fireEvent.click(screen.getByText(/tab_layout/));

    expect(screen.queryByText("slider:store_x_offset")).not.toBeInTheDocument();
    expect(screen.queryByText("slider:store_y_offset")).not.toBeInTheDocument();
    expect(screen.getByText("slider:x_offset")).toBeInTheDocument();
    expect(screen.getByText("slider:y_offset")).toBeInTheDocument();
  });

  it("shows yellow update indicator dot on Info tab only when updateAvailable is true", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    usePluginUpdateMock.mockReturnValue({
      versionInfo: { current: "2.1.0", latest: "2.1.1", update_available: true },
      updateAvailable: true,
      refresh: vi.fn(),
    });

    const { rerender } = render(React.createElement(Settings));
    expect(screen.getByTestId("info-tab-update-dot")).toBeInTheDocument();

    usePluginUpdateMock.mockReturnValue({
      versionInfo: { current: "2.1.1", latest: "2.1.1", update_available: false },
      updateAvailable: false,
      refresh: vi.fn(),
    });
    rerender(React.createElement(Settings));
    expect(screen.queryByTestId("info-tab-update-dot")).not.toBeInTheDocument();
  });

  it("cycles tabs forward on R1 (BUMPER_RIGHT) even from nested controls", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));

    const nestedEl = screen.getByText("dropdown:target_language");
    fireEvent(nestedEl, new CustomEvent("decky-button-down", { detail: { button: 6 }, bubbles: true }));
    expect(screen.getByText("dropdown:badge_position")).toBeInTheDocument();

    const layoutChild = screen.getByText("slider:x_offset");
    fireEvent(layoutChild, new CustomEvent("decky-button-down", { detail: { button: 6 }, bubbles: true }));
    expect(screen.getByText("links-en")).toBeInTheDocument();

    const infoChild = screen.getByText("links-en");
    fireEvent(infoChild, new CustomEvent("decky-button-down", { detail: { button: 6 }, bubbles: true }));
    expect(screen.getByText("dropdown:target_language")).toBeInTheDocument();
  });

  it("cycles tabs backward on L1 (BUMPER_LEFT) with wrap-around", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));

    const nestedEl = screen.getByText("dropdown:target_language");
    fireEvent(nestedEl, new CustomEvent("decky-button-down", { detail: { button: 5 }, bubbles: true }));
    expect(screen.getByText("links-en")).toBeInTheDocument();

    fireEvent(screen.getByText("links-en"), new CustomEvent("decky-button-down", { detail: { button: 5 }, bubbles: true }));
    expect(screen.getByText("dropdown:badge_position")).toBeInTheDocument();

    fireEvent(screen.getByText("slider:x_offset"), new CustomEvent("decky-button-down", { detail: { button: 5 }, bubbles: true }));
    expect(screen.getByText("dropdown:target_language")).toBeInTheDocument();
  });

  it("cycles tabs when clicking L1 and R1 pill indicators", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));

    fireEvent.click(screen.getByTestId("tab-bumper-right"));
    expect(screen.getByText("dropdown:badge_position")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("tab-bumper-left"));
    expect(screen.getByText("dropdown:target_language")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("tab-bumper-left"));
    expect(screen.getByText("links-en")).toBeInTheDocument();
  });

  it("switches tabs on '[' and ']' outside inputs, but ignores typing inside promo input", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));

    const tabPanel = screen.getByRole("tabpanel");
    fireEvent.keyDown(tabPanel, { key: "]" });
    expect(screen.getByText("dropdown:badge_position")).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("tabpanel"), { key: "]" });
    expect(screen.getByText("links-en")).toBeInTheDocument();

    const promoInput = screen.getByLabelText("promo_code");
    fireEvent.keyDown(promoInput, { key: "[" });
    expect(screen.getByText("links-en")).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("tabpanel"), { key: "[" });
    expect(screen.getByText("dropdown:badge_position")).toBeInTheDocument();
  });

  it("exposes WAI-ARIA tablist, tab, tabpanel, and aria-selected attributes across tab switches", () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));

    const tablist = screen.getByRole("tablist");
    expect(tablist).toHaveAttribute("data-flow-children", "row");

    const generalTab = screen.getByRole("tab", { name: /tab_general/ });
    const layoutTab = screen.getByRole("tab", { name: /tab_layout/ });
    const infoTab = screen.getByRole("tab", { name: /tab_info/ });

    expect(generalTab).toHaveAttribute("aria-selected", "true");
    expect(layoutTab).toHaveAttribute("aria-selected", "false");
    expect(infoTab).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", generalTab.id);

    fireEvent.click(layoutTab);
    expect(generalTab).toHaveAttribute("aria-selected", "false");
    expect(layoutTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", layoutTab.id);
  });

  it("moves Steam GamepadUI controller focus and DOM focus to the newly active tab on L1/R1", async () => {
    useSettingsMock.mockReturnValue(makeSettingsState());
    render(React.createElement(Settings));

    const generalTab = screen.getByRole("tab", { name: /tab_general/ });
    generalTab.focus();
    expect(document.activeElement?.id).toBe("settings-tab-general");

    fireEvent(generalTab, new CustomEvent("decky-button-down", { detail: { button: 6 }, bubbles: true }));
    await waitFor(() => {
      expect(navNodesById["settings-tab-layout"]?.BTakeFocus).toHaveBeenCalledWith(0);
      expect(document.activeElement?.id).toBe("settings-tab-layout");
    });

    const layoutTab = screen.getByRole("tab", { name: /tab_layout/ });
    fireEvent(layoutTab, new CustomEvent("decky-button-down", { detail: { button: 5 }, bubbles: true }));
    await waitFor(() => {
      expect(navNodesById["settings-tab-general"]?.BTakeFocus).toHaveBeenCalledWith(0);
      expect(document.activeElement?.id).toBe("settings-tab-general");
    });
  });

  it("hides LBK launcher status and action buttons when LBK integration is disabled", async () => {
    const lbkMod = await import("../src/hooks/useLbkTranslations");
    vi.mocked(lbkMod.getLbkStatus).mockResolvedValue({ installed: false });
    useSettingsMock.mockReturnValue(makeSettingsState({ targetLanguage: "uk", enableLbkIntegration: false }));

    const { rerender } = render(React.createElement(Settings));
    await waitFor(() => expect(screen.getByText("toggle:lbk_integration:false")).toBeInTheDocument());
    expect(screen.queryByText("lbk_install_launcher")).not.toBeInTheDocument();
    expect(screen.queryByText("lbk_launcher_missing")).not.toBeInTheDocument();

    useSettingsMock.mockReturnValue(makeSettingsState({ targetLanguage: "uk", enableLbkIntegration: true }));
    rerender(React.createElement(Settings));
    await waitFor(() => expect(screen.getByText("lbk_install_launcher")).toBeInTheDocument());
  });
});
