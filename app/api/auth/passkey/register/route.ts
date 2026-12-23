import { getDb } from "@/lib/db";
import { apiUser } from "@/lib/auth/guards";
import { verifyRegistration } from "@/lib/auth/passkeys";
import { tellOwner } from "@/lib/chain/accounts";
import { body, route } from "@/lib/http";

export const POST = route(async (req) => {
  const { response, deviceName } = await body(req);
  const [db, user] = [await getDb(), await apiUser()];
  // Someone else in this account could do this to keep a way in, so its owner hears of it.
  await verifyRegistration(db, user, response, typeof deviceName === "string" ? deviceName.slice(0, 60) : undefined, () => tellOwner(db, user.id, "Face ID sign-in was turned on for a device."));
  return { ok: true };
});
