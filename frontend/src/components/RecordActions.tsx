import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Alert, btn, canReviewRole, canWriteRole } from "./ui";

type Action = "submit" | "approve" | "reject" | "duplicate";

export function RecordActions({
  record,
  basePath,
  run,
  onChanged,
}: {
  record: { id: string; status: string };
  basePath: string;
  run: (id: string, action: Action) => Promise<any>;
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const write = canWriteRole(user?.role);
  const review = canReviewRole(user?.role);

  const act = async (action: Action) => {
    setError("");
    try {
      const res = await run(record.id, action);
      if (action === "duplicate") navigate(`${basePath}/${res.id}/edit`);
      else onChanged();
    } catch (err: any) {
      setError(err?.message || "Amal bajarilmadi");
    }
  };

  return (
    <div className="space-y-2 no-print">
      <div className="flex gap-2 flex-wrap">
        <Link to={basePath} className={btn.ghost}>← Ro‘yxat</Link>
        {write && record.status === "DRAFT" && (
          <>
            <Link to={`${basePath}/${record.id}/edit`} className={btn.ghost}>Tahrirlash</Link>
            <button type="button" onClick={() => act("submit")} className={btn.primary}>Tekshiruvga yuborish</button>
          </>
        )}
        {review && record.status === "REVIEW" && (
          <>
            <button type="button" onClick={() => act("approve")} className={btn.success}>Tasdiqlash</button>
            <button type="button" onClick={() => act("reject")} className={btn.danger}>Qaytarish</button>
          </>
        )}
        {write && <button type="button" onClick={() => act("duplicate")} className={btn.ghost}>Nusxa olish</button>}
        <button type="button" onClick={() => window.print()} className={btn.ghost}>Chop etish / PDF</button>
      </div>
      <Alert>{error}</Alert>
    </div>
  );
}
