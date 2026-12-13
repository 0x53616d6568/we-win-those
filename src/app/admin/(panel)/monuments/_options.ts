import { martyrOptions } from "@/lib/admin-data";
import type { MartyrOption } from "@/components/admin/MartyrPicker";

export async function pickerOptions(): Promise<MartyrOption[]> {
  return (await martyrOptions()).map((m) => ({
    id: m.id,
    publicId: m.publicId,
    label: `${m.firstNameAr} ${m.lastNameAr}`,
    latin: `${m.firstNameFr} ${m.lastNameFr}`.trim(),
    place: m.deathPlaceAr,
  }));
}
