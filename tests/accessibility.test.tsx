import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

const openInLbkMock = vi.fn();

vi.mock("@decky/api", () => ({ call: vi.fn().mockResolvedValue(null) }));

vi.mock("@decky/ui", () => ({
  DialogButton: ({
    children,
    focusable: _focusable,
    noFocusRing: _noFocusRing,
    ...rest
  }: any) => React.createElement("button", rest, children),
  DialogBody: ({ children }: any) => React.createElement("div", {}, children),
  DialogHeader: ({ children }: any) => React.createElement("div", {}, children),
  ModalRoot: ({ children }: any) => React.createElement("div", { role: "dialog" }, children),
  PanelSection: ({ children, title }: any) => React.createElement("section", { "data-title": title }, children),
  PanelSectionRow: ({ children }: any) => React.createElement("div", {}, children),
  Focusable: ({
    children,
    onButtonDown: _onButtonDown,
    onActivate: _onActivate,
    noFocusRing: _noFocusRing,
    "flow-children": flowChildren,
    ...rest
  }: any) =>
    React.createElement(
      "div",
      {
        ...(flowChildren ? { "data-flow-children": flowChildren } : {}),
        ...rest,
      },
      children
    ),
}));

vi.mock("../src/translations", () => ({
  t: (k: string) => k,
}));

vi.mock("../src/hooks/useLbkTranslations", () => ({
  openInLbk: (...args: any[]) => openInLbkMock(...args),
  installLbkLauncher: vi.fn(),
}));

vi.mock("../src/utils", () => ({
  openInSteamBrowser: vi.fn(),
}));

import { DonateCard } from "../src/components/DonateCard";
import { LbkModal } from "../src/components/LbkModal";

describe("Accessibility for DonateCard and LbkModal", () => {
  beforeEach(() => {
    openInLbkMock.mockReset();
  });

  it("DonateCard provides ARIA state and live QR region on QR toggle buttons", () => {
    render(React.createElement(DonateCard, { lang: "en", openUrl: vi.fn() }));

    const kofiQrBtn = screen.getByRole("button", { name: "Ko-fi QR" });
    const cryptoQrBtn = screen.getByRole("button", { name: "crypto_support QR" });

    expect(kofiQrBtn).toHaveAttribute("title", "Ko-fi QR");
    expect(kofiQrBtn).toHaveAttribute("aria-expanded", "false");
    expect(kofiQrBtn).toHaveAttribute("aria-pressed", "false");

    expect(cryptoQrBtn).toHaveAttribute("title", "crypto_support QR");
    expect(cryptoQrBtn).toHaveAttribute("aria-expanded", "false");
    expect(cryptoQrBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(kofiQrBtn);
    expect(kofiQrBtn).toHaveAttribute("aria-expanded", "true");
    expect(kofiQrBtn).toHaveAttribute("aria-pressed", "true");
    expect(cryptoQrBtn).toHaveAttribute("aria-expanded", "false");

    const qrRegion = screen.getByRole("region", { name: "Ko-fi QR Code" });
    expect(qrRegion).toHaveAttribute("aria-live", "polite");

    fireEvent.click(cryptoQrBtn);
    expect(cryptoQrBtn).toHaveAttribute("aria-expanded", "true");
    expect(kofiQrBtn).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("region", { name: "Crypto QR Code" })).toHaveAttribute("aria-live", "polite");
  });

  it("LbkModal wraps bottom action buttons in horizontal Focusable and renders live launch feedback", async () => {
    openInLbkMock.mockResolvedValue({ success: true, method: "flatpak" });

    render(
      React.createElement(LbkModal, {
        gameName: "Hollow Knight",
        kuliUrl: "https://kuli.com.ua/hollow-knight",
        lang: "en",
        closeModal: vi.fn(),
        translations: [
          {
            id: "1",
            slug: "hollow-knight",
            name: "Hollow Knight",
            team: "Team UA",
            version: "1.0",
            status: "released",
            translation_progress: 100,
            voice_progress: null,
            has_voice: false,
            has_achievements: false,
            ai: null,
            installed: false,
            installed_version: null,
            deep_link: "lbk://games/hollow-knight/Team%20UA",
          },
        ],
      })
    );

    const kuliBtn = screen.getByRole("button", { name: /kuli_website/ });
    const closeBtn = screen.getByRole("button", { name: "close" });
    const bottomRow = kuliBtn.parentElement;

    expect(bottomRow).not.toBeNull();
    expect(bottomRow).toBe(closeBtn.parentElement);
    expect(bottomRow).toHaveAttribute("data-flow-children", "row");

    fireEvent.click(screen.getByRole("button", { name: /lbk_install_in_lbk/ }));
    await waitFor(() => {
      const status = screen.getByRole("status");
      expect(status).toHaveTextContent("lbk_launched");
      expect(status).toHaveAttribute("aria-live", "polite");
    });
  });
});
