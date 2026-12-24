export function isProductUnpublishDue(scheduledUnpublishAt?: Date | null, now = Date.now()) {
  return scheduledUnpublishAt != null && scheduledUnpublishAt.getTime() <= now;
}

export function validateProductUnpublishTime(
  scheduledUnpublishAt: Date | null,
  scheduledPublishAt: Date | null,
  active: boolean,
) {
  if (!scheduledUnpublishAt) return null;
  if (isProductUnpublishDue(scheduledUnpublishAt)) return "預約下架時間需晚於現在";
  if (scheduledPublishAt && scheduledUnpublishAt <= scheduledPublishAt) return "預約下架時間需晚於預約上架時間";
  if (!active && !scheduledPublishAt) return "請先選擇立即上架或設定預約上架時間";
  return null;
}
