import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createFamilyAction = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions", () => ({ createFamilyAction }));

import { CreateFamilyForm } from "./create-family-form";

describe("CreateFamilyForm", () => {
  beforeEach(() => createFamilyAction.mockReset());

  it("submits the family name", async () => {
    createFamilyAction.mockResolvedValue({ done: true });
    render(<CreateFamilyForm />);

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Family name"), "The Smiths");
    await user.click(screen.getByRole("button", { name: "Create family" }));

    expect(createFamilyAction).toHaveBeenCalledTimes(1);
    const formData = createFamilyAction.mock.calls[0][1] as FormData;
    expect(formData.get("name")).toBe("The Smiths");
  });

  it("shows the error the server returns", async () => {
    createFamilyAction.mockResolvedValue({
      error: "Enter a name for your family.",
    });
    render(<CreateFamilyForm />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Create family" }));

    expect(
      await screen.findByText("Enter a name for your family."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Family name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("mentions joining through an invitation", () => {
    render(<CreateFamilyForm />);
    expect(screen.getByText(/invitation email/)).toBeInTheDocument();
  });
});
