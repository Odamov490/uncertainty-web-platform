import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

export interface NotificationInput {
  type: string;
  title: string;
  body?: string;
  link?: string;
  /** The same key never notifies a user twice. */
  dedupeKey?: string;
}

export const REVIEWERS = ["METROLOGIST", "ADMIN", "REVIEWER"] as const;

/** Notifies reviewers of the laboratory and, optionally, named people. Returns how many were new. */
export async function notify(
  laboratoryId: string,
  n: NotificationInput,
  opts: { userIds?: Array<string | null | undefined>; reviewers?: boolean } = {},
  db: Prisma.TransactionClient = prisma
): Promise<number> {
  const named = (opts.userIds ?? []).filter((x): x is string => Boolean(x));
  const users = await db.user.findMany({
    where: {
      laboratoryId,
      isActive: true,
      OR: [{ id: { in: named } }, ...(opts.reviewers === false ? [] : [{ role: { in: [...REVIEWERS] } }])],
    },
    select: { id: true },
  });
  const { count } = await db.notification.createMany({
    skipDuplicates: true,
    data: users.map((u) => ({ laboratoryId, userId: u.id, ...n })),
  });
  return count;
}

/** Sends a short message when TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set; otherwise does nothing. */
export async function telegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) console.error(`Telegram: HTTP ${res.status}`);
  } catch (err: any) {
    // The error may contain the request URL with the token, so only its name is logged.
    console.error("Telegram message was not sent:", err?.name);
  }
}
