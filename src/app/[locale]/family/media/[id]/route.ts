import { familyMediaResponse } from "@/lib/family-media";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return familyMediaResponse((await params).id, request.headers.get("range"));
}
