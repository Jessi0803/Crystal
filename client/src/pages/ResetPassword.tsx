import { BrandImageMark } from "@/components/BrandMark";
import { useState } from "react";
import { IconBadge } from "@/components/LineIcon";
import { CircleCheck } from "lucide-react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function ResetPassword() {
  const [, navigate] = useLocation();
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  const mutation = trpc.member.resetPassword.useMutation({
    onSuccess: () => {
      setDone(true);
      toast.success("密碼已重設，請重新登入");
    },
    onError: (err) => {
      toast.error(err.message || "重設失敗，連結可能已過期");
    },
  });

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!form.password) newErrors.password = "請輸入新密碼";
    else if (form.password.length < 8) newErrors.password = "密碼至少需要 8 個字元";
    if (form.password !== form.confirmPassword) newErrors.confirmPassword = "兩次密碼不一致";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    mutation.mutate({ token, newPassword: form.password });
  };

  if (!token) {
    return (
      <div className="auth-page min-h-screen bg-sf-cream flex items-center justify-center px-4">
        <div className="auth-card auth-invalid text-center">
          <p className="auth-kicker">RESET PASSWORD</p>
          <h1>重設連結無效</h1>
          <p className="text-sm text-sf-muted font-body mb-6">請重新申請密碼重設連結，再從信件開啟。</p>
          <Link href="/forgot-password">
            <button className="btn-primary">重新申請</button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page min-h-screen bg-sf-cream flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="auth-brand mb-10 flex justify-center">
          <Link href="/" className="inline-flex">
            <BrandImageMark />
          </Link>
        </div>

        <div className="auth-card rounded-lg bg-white border border-sf-line p-8 sm:p-10">
          <p className="auth-kicker">RESET PASSWORD</p>
          {done ? (
            <div className="text-center py-4">
              <IconBadge icon={CircleCheck} tone="success" />
              <h2
                className="text-lg font-medium text-sf-ink mb-3"
                style={{ fontFamily: "'Noto Sans TC', sans-serif" }}
              >
                密碼已重設
              </h2>
              <p className="text-sm text-sf-muted font-body mb-6">
                請使用新密碼重新登入
              </p>
              <Link href="/login">
                <button className="rounded-full bg-sf-accent text-white px-8 py-2.5 text-sm font-body hover:bg-sf-accent-hover transition-colors">
                  前往登入
                </button>
              </Link>
            </div>
          ) : (
            <>
              <h1
                className="text-xl font-light tracking-[0.08em] text-sf-ink mb-1"
                style={{ fontFamily: "\'Noto Serif TC\', serif" }}
              >
                設定新密碼
              </h1>
              <p className="text-xs text-sf-muted font-body mb-8">
                請輸入您的新密碼（至少 8 個字元）
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label htmlFor="auth-password" className="block text-xs tracking-[0.08em] text-sf-text mb-1.5 font-body">
                    新密碼
                  </label>
                  <input
                    type="password"
                    id="auth-password" autoComplete="new-password" aria-invalid={Boolean(errors.password)}
                value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="至少 8 個字元"
                    className={`w-full border px-4 py-3 text-sm font-body outline-none transition-colors focus:border-sf-accent ${
                      errors.password ? "border-red-400" : "border-sf-line-strong"
                    }`}
                  />
                  {errors.password && (
                    <p className="text-xs text-red-500 mt-1 font-body">{errors.password}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="auth-confirmPassword" className="block text-xs tracking-[0.08em] text-sf-text mb-1.5 font-body">
                    確認新密碼
                  </label>
                  <input
                    type="password"
                    id="auth-confirmPassword" autoComplete="new-password" aria-invalid={Boolean(errors.confirmPassword)}
                value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    placeholder="再次輸入新密碼"
                    className={`w-full border px-4 py-3 text-sm font-body outline-none transition-colors focus:border-sf-accent ${
                      errors.confirmPassword ? "border-red-400" : "border-sf-line-strong"
                    }`}
                  />
                  {errors.confirmPassword && (
                    <p className="text-xs text-red-500 mt-1 font-body">{errors.confirmPassword}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={mutation.isPending}
                  className="w-full rounded-full bg-sf-accent text-white py-3 text-sm tracking-[0.12em] font-body hover:bg-sf-accent-hover transition-colors disabled:opacity-60"
                >
                  {mutation.isPending ? "重設中..." : "確認重設密碼"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
