// The rules for a family's name. A plain module, so both the auth hooks
// (auth.ts) and the families module can use it without importing each other.

export const MAX_FAMILY_NAME_LENGTH = 50;

export function familyNameError(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return "Enter a name for your family.";
  if (trimmed.length > MAX_FAMILY_NAME_LENGTH) {
    return `The name must be at most ${MAX_FAMILY_NAME_LENGTH} characters.`;
  }
  return undefined;
}
