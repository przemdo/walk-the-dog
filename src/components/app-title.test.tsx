import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppTitle } from "./app-title";

describe("AppTitle", () => {
  it("renders the app name as the page heading", () => {
    render(<AppTitle />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Walk the Dog" }),
    ).toBeInTheDocument();
  });
});

export const lintGateCheck: any = "not allowed";
