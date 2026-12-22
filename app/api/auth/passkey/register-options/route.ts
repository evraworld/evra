import { getDb } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { registrationOptions } from "@/lib/auth/passkeys";
import { route } from "@/lib/http";

// `?for=account` asks for a passkey that will sign for the person's smart account.
export const POST = route(async (req) => registrationOptions(await getDb(), await apiUser(), new URL(req.url).searchParams.get("for") === "account" ? "account" : "signin"));
