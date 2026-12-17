import { z } from "zod";
import { openAdmin } from "@/billing/admin-route";
import { isValidAmountMinor } from "@/billing/offers";
import { isPackageCode, type PackageCode } from "@/billing/packages";
import { json, readRequest } from "@/budget/request";

export const dynamic = "force-dynamic";

const schema = z.strictObject({
  package: z.custom<PackageCode>(isPackageCode, "Not a package."),
  currency: z.enum(["GBP", "EUR"]),
  amountMinor: z.custom<number>(isValidAmountMinor, "The amount is an integer from 50 to 100000."),
  active: z.boolean(),
});

/** Sets the price of a package in a currency. Administrators only. */
export async function POST(request: Request): Promise<Response> {
  const opened = await openAdmin(request);
  if ("response" in opened) return opened.response;
  const read = await readRequest(request, schema);
  if ("response" in read) return read.response;
  const { source, session } = opened;
  try {
    await source.setPrice({
      packageCode: read.data.package,
      currency: read.data.currency,
      amountMinor: read.data.amountMinor,
      active: read.data.active,
      updatedBy: session.email,
    });
  } catch {
    return json({ error: "not-saved" }, 500);
  }
  return json({ saved: true });
}
