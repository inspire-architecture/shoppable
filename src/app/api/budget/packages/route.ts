import { optimize } from "@/budget/optimize";
import { json, loadCandidates, readRequest, servesMarket, toBrief } from "@/budget/request";
import { packagesRequest } from "@/budget/schema";

export const dynamic = "force-dynamic";

/**
 * `POST /api/budget/packages`: the three furnishing packages for a brief and
 * a list of product ids, computed on the server from the catalogue's prices.
 * Every package returned costs at most the budget minus the reserve; when
 * none can, the answer says why and offers a reduced scope.
 */
export async function POST(request: Request): Promise<Response> {
  const read = await readRequest(request, packagesRequest);
  if ("response" in read) return read.response;
  const r = read.data;
  if (!servesMarket(r.country, r.currency)) {
    return json({ error: "country-not-served" }, 422);
  }
  const { candidates, unknown } = await loadCandidates(r);
  const result = optimize(candidates, toBrief(r));
  // Unknown ids come in request order; sorted, the answer does not depend on it.
  const unknownSorted = [...unknown].sort((a, b) => (a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0));
  return json({ ...result, excluded: [...unknownSorted, ...result.excluded] });
}
