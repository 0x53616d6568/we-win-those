import { requireUser } from "@/lib/auth";
import { familyMediaResponse } from "@/lib/family-media";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireUser("users.manage");
  return familyMediaResponse((await params).id, request.headers.get("range"), true);
}
