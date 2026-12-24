/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * Initialized cleanly for offline typechecking; `npx convex dev` regenerates this automatically.
 * @module
 */

import type * as auth from "../auth.js";
import type * as orders from "../orders.js";
import type * as orgs from "../orgs.js";
import type * as r2 from "../r2.js";
import type * as users from "../users.js";

import type { ComponentApi as AuthComponentApi } from "@convex-dev/auth/_generated/component.js";
import type { ComponentApi as AuthGoogleComponentApi } from "@convex-dev/auth/components/google/_generated/component.js";
import type { ComponentApi as AuthPasswordComponentApi } from "@convex-dev/auth/components/password/_generated/component.js";
import type { ComponentApi as AuthUsernameComponentApi } from "@convex-dev/auth/components/username/_generated/component.js";
import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  orders: typeof orders;
  orgs: typeof orgs;
  r2: typeof r2;
  users: typeof users;
}>;

export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: AuthComponentApi<"auth">;
  authGoogle: AuthGoogleComponentApi<"authGoogle">;
  authPassword: AuthPasswordComponentApi<"authPassword">;
  authUsername: AuthUsernameComponentApi<"authUsername">;
};
