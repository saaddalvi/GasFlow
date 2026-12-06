import {
  matchedSchema,
  newMatchSchema,
  pendingListSchema,
  pendingQuerySchema,
  returnCustomerListQuerySchema,
  returnCustomerListSchema,
  unmatchedListQuerySchema,
  unmatchedListSchema,
} from "@gasflow/shared";
import type { FastifyInstance } from "fastify";
import type { AppDependencies } from "../app";
import { parseRequest } from "../refusal";
import { matchUnmatched } from "../services/ledger";
import { listPending, listReturnCustomers } from "../services/pending";
import { listUnmatched, noSuchReturn } from "../services/unmatched";
import { idParam } from "./id-param";

/** Every staff member matches the returns left unmatched. */
export function returnRoutes(app: FastifyInstance, { db, clock }: AppDependencies): void {
  app.get("/api/returns/customers", async (request) => {
    const query = parseRequest(returnCustomerListQuerySchema, request.query);
    return returnCustomerListSchema.parse(await listReturnCustomers(db, query));
  });

  app.get("/api/returns/pending", async (request) => {
    const query = parseRequest(pendingQuerySchema, request.query);
    return pendingListSchema.parse(await listPending(db, clock, query));
  });

  app.get("/api/returns/unmatched", async (request) => {
    const query = parseRequest(unmatchedListQuerySchema, request.query);
    return unmatchedListSchema.parse(await listUnmatched(db, query));
  });

  app.post("/api/returns/:returnId/matches", async (request, reply) => {
    const returnId = idParam(request, "returnId", noSuchReturn);
    const match = parseRequest(newMatchSchema, request.body);
    const matched = await matchUnmatched(db, returnId, match);
    reply.code(201);
    return matchedSchema.parse(matched);
  });
}
