import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("web app manifest", () => {
  it("describes an installable standalone app", () => {
    expect(manifest()).toMatchObject({
      name: "Walk the Dog",
      start_url: "/",
      display: "standalone",
    });
  });

  it("provides 192 px and 512 px icons", () => {
    const sizes = manifest().icons?.map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });
});
