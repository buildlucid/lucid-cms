import type { Actor } from "../permission/actor.js";
import type { McpToolAuthority } from "./types.js";

/** Reads as the connection's user with their live permissions, or as the system. */
const getMcpActor = (authority: McpToolAuthority): Actor =>
	authority.principal.type === "user"
		? { type: "user", userId: authority.principal.userId }
		: { type: "system" };

export default getMcpActor;
