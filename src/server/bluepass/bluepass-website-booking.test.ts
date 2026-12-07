import { afterEach, describe, expect, it, vi } from "vitest";
import { recordPaidCharterOnWebsite } from "./bluepass-website-booking";

const inquiry = { id: "inq1", selectedYachtSlug: "aliikai", travellerName: "Ayu", travellerPhone: "+6287894279020", travellerEmail: null } as never;
const quote = { id: "inq1", dateWindow: "18 December", guests: 4, grossPriceCents: 890000, currency: "USD", destination: "Raja Ampat" } as never;
const today = new Date("2026-12-07T00:00:00Z");

afterEach(() => vi.unstubAllEnvs());

describe("recordPaidCharterOnWebsite", () => {
  it("skips when the website bridge is not configured", async () => {
    vi.stubEnv("BLUEPASS_APP_URL", "");
    vi.stubEnv("NEXT_PUBLIC_BLUEPASS_APP_URL", "");
    const result = await recordPaidCharterOnWebsite({ inquiry, quote }, { today });
    expect(result.status).toBe("skipped");
  });

  it("sends the charter with the day read from the request", async () => {
    vi.stubEnv("BLUEPASS_APP_URL", "https://web.test/");
    vi.stubEnv("BLUEPASS_APP_SERVICE_TOKEN", "t0ken");
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ ok: true, reference: "BP-ABC123", conflict: false }), { status: 200 }));
    const result = await recordPaidCharterOnWebsite({ inquiry, quote }, { today, fetcher: fetcher as never });
    expect(result).toEqual({ status: "booked", reference: "BP-ABC123", conflict: false });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://web.test/api/internal/charter-bookings");
    expect(JSON.parse(String(init.body))).toMatchObject({ yachtSlug: "aliikai", departsOn: "2026-12-18", guests: 4, totalCents: 890000, inquiryId: "inq1" });
  });

  it("skips, without calling the website, when the request names no exact day", async () => {
    vi.stubEnv("BLUEPASS_APP_URL", "https://web.test");
    vi.stubEnv("BLUEPASS_APP_SERVICE_TOKEN", "t0ken");
    const fetcher = vi.fn();
    const result = await recordPaidCharterOnWebsite({ inquiry, quote: { ...(quote as object), dateWindow: "mid December" } as never }, { today, fetcher: fetcher as never });
    expect(result.status).toBe("skipped");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reports a refusal instead of throwing", async () => {
    vi.stubEnv("BLUEPASS_APP_URL", "https://web.test");
    vi.stubEnv("BLUEPASS_APP_SERVICE_TOKEN", "t0ken");
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: "No operator account is linked to aliikai." }), { status: 422 }));
    const result = await recordPaidCharterOnWebsite({ inquiry, quote }, { today, fetcher: fetcher as never });
    expect(result).toEqual({ status: "failed", reason: "No operator account is linked to aliikai." });
  });
});
