import { auth } from "@clerk/nextjs/server";
import { partyListQuerySchema } from "@gasflow/shared";
import { fetchParties } from "@/lib/api";
import { answerLookup } from "@/lib/lookup-route";

/**
 * The company's customers whose names match, inactive ones too, for the
 * picker on the stock card.
 */
export async function GET(request: Request) {
  await auth.protect();
  const schema = partyListQuerySchema.transform((query) => ({
    ...query,
    inactive: true,
  }));
  return answerLookup(request, schema, fetchParties);
}
