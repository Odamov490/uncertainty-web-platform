import { DEFAULT_SETTINGS, type LaboratorySettings } from "../../../shared/src/index";
import { type AuthRequest, labOf } from "../middleware/auth";
import { parseJson } from "./fields";
import { prisma } from "./prisma";

/** Saved settings of the laboratory on top of the defaults. */
export async function getSettings(laboratoryId: string): Promise<LaboratorySettings> {
  const rows = await prisma.setting.findMany({ where: { laboratoryId } });
  const saved = Object.fromEntries(
    rows.map((r) => [r.key, parseJson<unknown>(r.valueJson, undefined)]).filter(([, v]) => v !== undefined)
  );
  return { ...DEFAULT_SETTINGS, ...saved };
}

const perRequest = new WeakMap<object, Promise<LaboratorySettings>>();
/** Read once per request, so lists do not query the settings for every row. */
export function settingsOf(req: AuthRequest): Promise<LaboratorySettings> {
  let s = perRequest.get(req);
  if (!s) perRequest.set(req, (s = getSettings(labOf(req))));
  return s;
}
