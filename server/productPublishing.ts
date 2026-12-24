import { and, inArray, sql, type SQL } from "drizzle-orm";
import { dbProducts } from "../drizzle/schema";
import { recordAuditEventSafely } from "./auditDb";
import { syncProductKnowledgeById } from "./crystalKnowledge";
import { getDb } from "./db";

export async function trySyncChatbotKnowledge(action: () => Promise<void>, productIds: string[] = []) {
  try {
    await action();
  } catch (error) {
    console.warn("[products] failed to sync chatbot product knowledge:", error);
    await recordAuditEventSafely({
      source: "system",
      category: "chatbot",
      action: "chatbot.knowledge.sync",
      outcome: "failed",
      severity: "warning",
      summary: "商品的 AI 客服知識同步失敗，AI 可能查不到最新的商品資訊",
      details: { productIds, error: error instanceof Error ? error.message : String(error) },
    });
  }
}

const unpublishDue = sql`${dbProducts.scheduledUnpublishAt} <= NOW()`;
export const productHasNotReachedUnpublishTime = sql`(${dbProducts.scheduledUnpublishAt} IS NULL OR ${dbProducts.scheduledUnpublishAt} > NOW())`;
const publishDue = sql`${dbProducts.active} = FALSE AND ${dbProducts.scheduledPublishAt} <= NOW() AND ${productHasNotReachedUnpublishTime}`;

async function applyDueSchedule(dueWhere: SQL, changes: Partial<typeof dbProducts.$inferInsert>) {
  const db = await getDb();
  if (!db) return;

  const due = await db.select({ id: dbProducts.id }).from(dbProducts).where(dueWhere);
  if (due.length === 0) return;

  const ids = due.map(product => product.id);
  const [result] = await db.update(dbProducts).set(changes).where(and(inArray(dbProducts.id, ids), dueWhere));
  if (result.affectedRows === 0) return;

  for (const id of ids) {
    await trySyncChatbotKnowledge(() => syncProductKnowledgeById(id), [id]);
  }
}

export function publishDueProducts() {
  return applyDueSchedule(publishDue, { active: true, scheduledPublishAt: null });
}

export function unpublishDueProducts() {
  return applyDueSchedule(unpublishDue, {
    active: false,
    scheduledPublishAt: null,
    scheduledUnpublishAt: null,
  });
}

export async function applyDueProductSchedules() {
  await Promise.all([unpublishDueProducts(), publishDueProducts()]);
}
