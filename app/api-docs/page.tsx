import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isLocalRequest } from "@/libs/local-only";
import { SwaggerViewer } from "./SwaggerViewer";

export const instant = false;

export default async function ApiDocsPage() {
  const reqHeaders = await headers();
  if (!isLocalRequest(reqHeaders)) {
    notFound();
  }

  return <SwaggerViewer />;
}
