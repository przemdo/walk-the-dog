import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient, resetMocks, router } from "../../../tests/unit/auth-mocks";

vi.mock("next/navigation", async () => {
  const { router } = await import("../../../tests/unit/auth-mocks");
  return { useRouter: () => router };
});
vi.mock("@/lib/auth-client", async () => {
  const { authClient } = await import("../../../tests/unit/auth-mocks");
  return { authClient };
});

import { LogOutButton } from "./log-out-button";

describe("LogOutButton", () => {
  beforeEach(() => resetMocks());

  it("signs out and returns to the home page", async () => {
    authClient.signOut.mockResolvedValue({ data: {}, error: null });
    render(<LogOutButton />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Log out" }));

    expect(authClient.signOut).toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith("/");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("can stay on a given page instead", async () => {
    authClient.signOut.mockResolvedValue({ data: {}, error: null });
    render(<LogOutButton redirectTo="/invite/inv-1" />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Log out" }));

    expect(router.replace).toHaveBeenCalledWith("/invite/inv-1");
  });
});
