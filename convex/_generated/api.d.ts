/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * Initialized cleanly for offline typechecking; `npx convex dev` regenerates this automatically.
 * @module
 */

import type * as orders from "../orders.js";
import type * as orgs from "../orgs.js";
import type * as r2 from "../r2.js";
import type * as users from "../users.js";
import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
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
