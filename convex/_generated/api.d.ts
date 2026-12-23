/* eslint-disable */
import type { ApiFromModules, FilterApi, FunctionReference } from "convex/server";
import type * as auth from "../auth.js";
import type * as cheques from "../cheques.js";
import type * as lib from "../lib.js";
import type * as servants from "../servants.js";
import type * as settlements from "../settlements.js";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  cheques: typeof cheques;
  lib: typeof lib;
  servants: typeof servants;
  settlements: typeof settlements;
}>;
export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
export declare const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">>;
