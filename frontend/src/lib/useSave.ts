import { useState } from "react";
import { toast } from "sonner";
import { t } from "../i18n/uz";

/** Runs a save with a busy flag, a toast and the server's message on failure. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const save = async (work: () => Promise<unknown>, done: string = t.common.saved) => {
    setBusy(true);
    try {
      await work();
      toast.success(done);
      return true;
    } catch (err: any) {
      toast.error(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}
