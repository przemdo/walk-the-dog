import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { eq } from "drizzle-orm";

import { type Database, getDb } from "@/db/client";
import * as schema from "@/db/schema";
import {
  getEnv,
  isRateLimitEnabled,
  resolveAppUrl,
  resolveTrustedOrigins,
} from "@/lib/env";

import { nameError } from "./accounts";
import { passwordResetEmail } from "./emails";
import { familyNameError } from "./family-name";
import { getMailer, type Mailer } from "./mail";
import { isFamilyRole } from "./roles";

const DAY = 60 * 60 * 24;

/**
 * Only the permissions the organization plugin checks. No role may delete a
 * family or change a member's role (both out of scope), and children get
 * nothing, so the plugin's own HTTP routes enforce the same rules as
 * src/server.
 */
const ac = createAccessControl({
  organization: ["update", "delete"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
} as const);

export const familyRoles = {
  parent: ac.newRole({
    organization: ["update"],
    member: ["delete"],
    invitation: ["create", "cancel"],
  }),
  child: ac.newRole({}),
};

/** Error codes our hooks and modules return, mapped to messages in the UI. */
export const FAMILY_ERRORS = {
  ALREADY_IN_FAMILY: "You already belong to a family.",
  INVALID_ROLE: "The role must be parent or child.",
} as const;

export type FamilyErrorCode = keyof typeof FAMILY_ERRORS;

export function familyError(
  code: FamilyErrorCode,
  status: "BAD_REQUEST" | "FORBIDDEN" = "BAD_REQUEST",
): APIError {
  return new APIError(status, { code, message: FAMILY_ERRORS[code] });
}

async function hasFamily(db: Database, userId: string): Promise<boolean> {
  const rows = await db
    .select({ id: schema.family_member.id })
    .from(schema.family_member)
    .where(eq(schema.family_member.userId, userId))
    .limit(1);
  return rows.length > 0;
}

export type AuthDeps = {
  db: Database;
  mailer: Mailer;
  /** The app's public URL; the auth API lives under `/api/auth`. */
  baseURL: string;
  /** Origins trusted besides `baseURL`, such as a preview's deployment URL. */
  trustedOrigins?: string[];
  secret: string;
  rateLimit: boolean;
};

/**
 * Builds the Better Auth instance. Families are the organization plugin's
 * organizations, stored as `family`, `family_member` and `family_invitation`.
 */
export function createAuth({
  db,
  mailer,
  baseURL,
  trustedOrigins = [],
  secret,
  rateLimit,
}: AuthDeps) {
  const refuseSecondFamily = async (userId: string) => {
    if (await hasFamily(db, userId)) throw familyError("ALREADY_IN_FAMILY");
  };

  return betterAuth({
    appName: "Walk the Dog",
    baseURL,
    trustedOrigins,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, token }) {
        await mailer.send(
          passwordResetEmail({
            appUrl: baseURL,
            to: user.email,
            name: user.name,
            token,
          }),
        );
      },
    },
    session: { expiresIn: 7 * DAY, updateAge: DAY },
    databaseHooks: {
      user: {
        create: {
          // A sign-up that bypasses the form still needs a name.
          before: async (user) => {
            const name = user.name?.trim() ?? "";
            if (!name) {
              throw new APIError("BAD_REQUEST", {
                code: "NAME_REQUIRED",
                message: "Enter your name.",
              });
            }
            return { data: { ...user, name } };
          },
        },
        update: {
          // Better Auth saves any name, even an empty one. This runs for
          // every user update, so one without a name passes through.
          before: async (changes) => {
            if (changes.name === undefined) return;
            // The request body isn't type-checked, so this may be anything.
            const name =
              typeof changes.name === "string" ? changes.name.trim() : "";
            const message = nameError(name);
            if (message) {
              throw new APIError("BAD_REQUEST", {
                code: name ? "NAME_TOO_LONG" : "NAME_REQUIRED",
                message,
              });
            }
            return { data: { ...changes, name } };
          },
        },
      },
    },
    rateLimit: {
      enabled: rateLimit,
      storage: "database",
      modelName: "rate_limit",
    },
    advanced: {
      // Better Auth skips the origin check when NODE_ENV=test. Keep it on
      // everywhere, so integration tests check origins as production does.
      disableOriginCheck: false,
      ipAddress: {
        ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"],
      },
    },
    plugins: [
      organization({
        ac,
        roles: familyRoles,
        creatorRole: "parent",
        organizationLimit: 1,
        invitationExpiresIn: 7 * DAY,
        disableOrganizationDeletion: true,
        schema: {
          organization: { modelName: "family" },
          member: { modelName: "family_member" },
          invitation: { modelName: "family_invitation" },
        },
        organizationHooks: {
          // One family per user. The unique index on family_member.user_id
          // is the final guarantee if two requests race.
          beforeCreateOrganization: async ({ user }) => {
            await refuseSecondFamily(user.id);
          },
          // The plugin only refuses an empty string.
          beforeUpdateOrganization: async ({ organization: changes }) => {
            if (changes.name === undefined) return;
            const message = familyNameError(changes.name);
            if (message) {
              throw new APIError("BAD_REQUEST", {
                code: "INVALID_NAME",
                message,
              });
            }
            return { data: { ...changes, name: changes.name.trim() } };
          },
          beforeAddMember: async ({ user }) => {
            await refuseSecondFamily(user.id);
          },
          beforeAcceptInvitation: async ({ user }) => {
            await refuseSecondFamily(user.id);
          },
          // The plugin also accepts its default roles; we allow only ours.
          beforeCreateInvitation: async ({ invitation }) => {
            const roles = String(invitation.role).split(",");
            if (roles.length !== 1 || !isFamilyRole(roles[0])) {
              throw familyError("INVALID_ROLE");
            }
          },
        },
      }),
      // Lets auth.api calls in Server Actions set cookies. Must be last.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as typeof globalThis & { __auth?: Auth };

/** The app's auth instance, configured from the environment on first use. */
export function getAuth(): Auth {
  if (!globalForAuth.__auth) {
    const env = getEnv();
    globalForAuth.__auth = createAuth({
      db: getDb(),
      mailer: getMailer(),
      baseURL: resolveAppUrl(env),
      trustedOrigins: resolveTrustedOrigins(env),
      secret: env.BETTER_AUTH_SECRET,
      rateLimit: isRateLimitEnabled(env),
    });
  }
  return globalForAuth.__auth;
}
