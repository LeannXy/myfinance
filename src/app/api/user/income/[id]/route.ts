import {
  getPersonalTransaction,
  updatePersonalTransaction,
} from "@/lib/transactions/personal-transaction-api";

type RouteContext = { params: Promise<{ id: string }> };

export function GET(request: Request, context: RouteContext) {
  return getPersonalTransaction(request, context, "income");
}

export function PATCH(request: Request, context: RouteContext) {
  return updatePersonalTransaction(request, context, "income");
}
