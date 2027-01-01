import { auth } from "@clerk/nextjs/server";
import { partyListQuerySchema } from "@gasflow/shared";
import { fetchParties } from "@/lib/api";
import { answerLookup } from "@/lib/lookup-route";

/** The customers who already have a whole name, inactive ones too. */
export async function GET(request: Request) {
  await auth.protect();
  const schema = partyListQuerySchema
    .required({ named: true })
    .transform((query) => ({ ...query, inactive: true }));
  return answerLookup(request, schema, fetchParties);
}
