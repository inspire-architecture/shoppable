import { isLocale } from "@/i18n/locales";
import { regionFor } from "@/markets/region";

// The country comes from the host's edge on every request; nothing is stored.
export const dynamic = "force-dynamic";

/**
 * The market a visitor starts in, from the country the host's edge reports
 * and the page's language (`?locale=`). The workspace asks once when it
 * opens; a market the visitor chooses themselves always wins.
 */
export async function GET(request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams.get("locale");
  const locale = asked !== null && isLocale(asked) ? asked : "en";
  const region = regionFor(request.headers.get("x-vercel-ip-country"), locale);
  return Response.json(region, { headers: { "Cache-Control": "private, no-store" } });
}
