import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

const api = vi.hoisted(() => ({ call: vi.fn(), install: vi.fn(), open: vi.fn() }));
vi.mock("@decky/api", () => ({ call: api.call }));
vi.mock("@decky/ui", () => ({
  DialogBody: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  ModalRoot: ({ children }: any) => <div>{children}</div>,
  Focusable: ({ children }: any) => <div>{children}</div>,
  DialogButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));
vi.mock("../src/hooks/useLbkTranslations", () => ({ installLbkLauncher: api.install, openInLbk: api.open }));
vi.mock("../src/translations", () => ({ t: (key: string) => key }));
vi.mock("../src/utils", () => ({ openInSteamBrowser: vi.fn() }));
import { LbkModal } from "../src/components/LbkModal";

describe("LBK launcher setup", () => {
  it("offers installation when the launcher is missing and enables opening after installation", async () => {
    api.call.mockResolvedValue({ installed: false });
    api.install.mockResolvedValue({ success: true, status: { installed: true } });
    render(<LbkModal lang="uk" gameName="Game" translations={[{ id: "1", slug: "game", team: "Team", name: "Game", version: null, status: "released", translation_progress: 100, voice_progress: null, has_voice: false, has_achievements: false, ai: null, installed: false, installed_version: null, deep_link: "" }]} />);
    const button = await screen.findByText("lbk_install_launcher");
    expect(screen.getByText("lbk_launcher_missing")).toBeInTheDocument();
    expect(screen.getByText("lbk_install_in_lbk").closest("button")).toBeDisabled();
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByText("lbk_install_in_lbk").closest("button")).not.toBeDisabled());
    expect(api.install).toHaveBeenCalledOnce();
  });
});
