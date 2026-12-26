import { companyListSchema, companySchema, newCompanySchema } from "@gasflow/shared";
import type { FastifyInstance } from "fastify";
import type { AppDependencies } from "../app";
import { adminOnly } from "../auth";
import { parseRequest } from "../refusal";
import {
  createCompany,
  deleteCompany,
  listCompanies,
  noSuchCompany,
  renameCompany,
} from "../services/companies";
import { idParam } from "./id-param";

/** Everyone reads the companies; only admins change them. */
export function companyRoutes(app: FastifyInstance, { db }: AppDependencies): void {
  const admin = { onRequest: adminOnly };

  app.get("/api/companies", async () =>
    companyListSchema.parse({ companies: await listCompanies(db) }),
  );

  app.post("/api/companies", admin, async (request, reply) => {
    const company = parseRequest(newCompanySchema, request.body);
    reply.code(201);
    return companySchema.parse(await createCompany(db, company));
  });

  app.patch("/api/companies/:companyId", admin, async (request) => {
    const companyId = idParam(request, "companyId", noSuchCompany);
    const changes = parseRequest(newCompanySchema, request.body);
    return companySchema.parse(await renameCompany(db, companyId, changes));
  });

  app.delete("/api/companies/:companyId", admin, async (request, reply) => {
    await deleteCompany(db, idParam(request, "companyId", noSuchCompany));
    return reply.code(204).send();
  });
}
