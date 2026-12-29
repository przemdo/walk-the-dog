import { vi } from "vitest";

// Shared mocks for the auth form tests. Each test file calls vi.mock with
// these, so the forms talk to fakes instead of the network and the router.

export const router = {
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
};

export const authClient = {
  signUp: { email: vi.fn() },
  signIn: { email: vi.fn() },
  signOut: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  updateUser: vi.fn(),
  changePassword: vi.fn(),
};

export function resetMocks() {
  for (const fn of [
    router.replace,
    router.push,
    router.refresh,
    authClient.signUp.email,
    authClient.signIn.email,
    authClient.signOut,
    authClient.requestPasswordReset,
    authClient.resetPassword,
    authClient.updateUser,
    authClient.changePassword,
  ]) {
    fn.mockReset();
  }
}
