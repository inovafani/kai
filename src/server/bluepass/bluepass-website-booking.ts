import { charterStartDate } from "@/core/bluepass/charter-date";
import { resolveBluePassAppServiceToken, resolveBluePassAppUrl } from "@/server/payments/operator-payout-account-client";
import type { BluePassInquiry } from "@prisma/client";
import type { BluePassQuote } from "@/server/bluepass/bluepass-quote";

export type WebsiteBookingResult =
  | { status: "booked"; reference: string; conflict: boolean }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

/**
 * Puts a paid charter on the operator's BluePass dashboard and blocks the day, by asking the
 * website (which owns that calendar; Kai's database is a separate one). Safe to call twice:
 * the website keys the booking on the inquiry id.
 *
 * Never throws. A charter we cannot place (no day we can read, website down) comes back as
 * "skipped"/"failed" so the caller can still tell the operator in words.
 */
export async function recordPaidCharterOnWebsite(
  input: { inquiry: BluePassInquiry; quote: BluePassQuote },
  deps: { fetcher?: typeof fetch; today?: Date } = {}
): Promise<WebsiteBookingResult> {
  const { inquiry, quote } = input;
  const baseUrl = resolveBluePassAppUrl();
  const token = resolveBluePassAppServiceToken();
  if (!baseUrl || !token) return { status: "skipped", reason: "website bridge not configured" };
  if (!inquiry.selectedYachtSlug) return { status: "skipped", reason: "no yacht on the inquiry" };

  const departsOn = charterStartDate(quote.dateWindow, deps.today);
  if (!departsOn) return { status: "skipped", reason: `no exact start day in "${quote.dateWindow ?? ""}"` };
  if (!quote.grossPriceCents || !quote.guests) return { status: "skipped", reason: "quote has no price or guest count" };

  try {
    const response = await (deps.fetcher ?? fetch)(`${baseUrl}/api/internal/charter-bookings`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        yachtSlug: inquiry.selectedYachtSlug,
        departsOn,
        guests: quote.guests,
        totalCents: quote.grossPriceCents,
        currency: quote.currency,
        leadName: inquiry.travellerName ?? "BluePass traveller",
        leadPhone: inquiry.travellerPhone,
        leadEmail: inquiry.travellerEmail,
        inquiryId: inquiry.id,
        tripLabel: quote.destination ? `${quote.destination} private charter` : null
      }),
      cache: "no-store"
    });
    const body = (await response.json().catch(() => null)) as { reference?: string; conflict?: boolean; error?: string } | null;
    if (!response.ok || !body?.reference) return { status: "failed", reason: body?.error ?? `website answered ${response.status}` };
    return { status: "booked", reference: body.reference, conflict: Boolean(body.conflict) };
  } catch (error) {
    return { status: "failed", reason: error instanceof Error ? error.message : "website unreachable" };
  }
}
