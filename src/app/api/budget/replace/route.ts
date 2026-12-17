import { replace } from "@/budget/replace";
import { json, loadCandidates, readRequest, servesMarket, toBrief } from "@/budget/request";
import { replaceRequest } from "@/budget/schema";

export const dynamic = "force-dynamic";

/**
 * `POST /api/budget/replace`: swaps one product in a selection and returns
 * the recalculated package, or refuses a swap that would break the budget
 * and lists alternatives that keep it.
 */
export async function POST(request: Request): Promise<Response> {
  const read = await readRequest(request, replaceRequest);
  if ("response" in read) return read.response;
  const r = read.data;
  if (!servesMarket(r.country, r.currency)) {
    return json({ error: "country-not-served" }, 422);
  }
  const { candidates } = await loadCandidates(r);
  return json(replace(r.selection, r.category, r.productId, candidates, toBrief(r)));
}
