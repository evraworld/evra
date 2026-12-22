import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { POST } from "@/app/api/jobs/run/route";

const call = (authorization?: string) => POST(new Request("https://evra.test/api/jobs/run", { method: "POST", headers: authorization ? { authorization } : {} }), undefined);

describe("the scheduled jobs", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("run only for whoever knows the secret", async () => {
    vi.stubEnv("CRON_SECRET", "right-secret");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong-secret")).status).toBe(401);
    const res = await call("Bearer right-secret");
    expect(res.status).toBe(200);
    expect((await res.json()).results).toMatchObject({ autoRelease: [], escrows: [], messages: 0 });
  });

  it("never run when no secret is set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect((await call("Bearer undefined")).status).toBe(401);
  });

  it("are the ones the host is told to call", () => {
    const { schedules } = JSON.parse(readFileSync("vercel.json", "utf8"));
    expect(schedules.jobs).toEqual({ schedule: "*/15 * * * *", path: "/api/jobs/run" });
  });
});
