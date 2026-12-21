// @vitest-environment node
import { APIError } from "better-auth/api";
import { describe, expect, it } from "vitest";

import {
  fail,
  forbidden,
  fromAuthError,
  noFamily,
  unauthenticated,
} from "./results";

describe("failures", () => {
  it("describe common refusals", () => {
    expect(unauthenticated()).toMatchObject({ ok: false, status: 401 });
    expect(forbidden()).toMatchObject({ ok: false, status: 403 });
    expect(noFamily()).toMatchObject({ ok: false, status: 404 });
    expect(fail(400, "X", "y")).toEqual({
      ok: false,
      status: 400,
      code: "X",
      message: "y",
    });
  });
});

describe("fromAuthError", () => {
  it("maps plugin codes to messages and keeps the status", () => {
    const failure = fromAuthError(
      new APIError("BAD_REQUEST", {
        code: "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER",
        message: "x",
      }),
    );
    expect(failure).toEqual({
      ok: false,
      status: 400,
      code: "YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER",
      message: "A family needs at least one parent.",
    });
  });

  it("keeps 401, 403 and 404 and treats other statuses as 400", () => {
    expect(fromAuthError(new APIError("FORBIDDEN", { code: "A" })).status).toBe(
      403,
    );
    expect(
      fromAuthError(new APIError("INTERNAL_SERVER_ERROR", { code: "A" }))
        .status,
    ).toBe(400);
  });

  it("uses a generic message for unknown codes", () => {
    expect(fromAuthError(new APIError("BAD_REQUEST")).message).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("rethrows anything that is not an auth error", () => {
    expect(() => fromAuthError(new Error("boom"))).toThrow("boom");
  });
});
