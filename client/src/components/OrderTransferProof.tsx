import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import type { SavedOrderAccess } from "@/lib/orderAccess";

export default function OrderTransferProof({ merchantTradeNo, access, onSuccess }: {
  merchantTradeNo: string; access: SavedOrderAccess; onSuccess: () => void;
}) {
  const [lastFive, setLastFive] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const submit = trpc.order.submitTransferCode.useMutation({
    onSuccess: () => { toast.success("轉帳資料已送出，待核對收款"); onSuccess(); },
    onError: error => toast.error(error.message),
  });
  async function send() {
    if (!receipt || !/^\d{5}$/.test(lastFive)) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(receipt.type) || receipt.size > 6 * 1024 * 1024) {
      toast.error("請選擇 6MB 以內的 JPG、PNG 或 WebP 截圖"); return;
    }
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(new Error("無法讀取圖片"));
        reader.readAsDataURL(receipt);
      });
      submit.mutate({ merchantTradeNo, ...access, lastFive,
        transferReceiptImageBase64: base64,
        transferReceiptImageContentType: receipt.type as "image/jpeg" | "image/png" | "image/webp",
      });
    } catch { toast.error("無法讀取圖片，請重新選擇"); }
  }
  return <div className="mt-5 space-y-4 border-t border-sf-line pt-4">
    <label className="block text-sm">轉出帳號末五碼
      <input aria-label="轉出帳號末五碼" inputMode="numeric" maxLength={5} value={lastFive}
        onChange={e => setLastFive(e.target.value.replace(/\D/g, "").slice(0, 5))}
        className="mt-2 w-full border border-sf-line bg-white px-3 py-3" />
    </label>
    <label className="block text-sm">轉帳成功截圖（6MB 以內）
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setReceipt(e.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm" />
    </label>
    <button type="button" className="btn-primary w-full" disabled={submit.isPending || !receipt || !/^\d{5}$/.test(lastFive)} onClick={send}>
      {submit.isPending ? "送出中…" : "送出轉帳資料"}
    </button>
  </div>;
}
