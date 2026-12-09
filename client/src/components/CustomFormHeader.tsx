import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function CustomFormHeader({ planLabel }: { planLabel: string }) {
  return (
    <header className="custom-form-header">
      <Link href="/custom" className="custom-form-back"><ArrowLeft size={15} strokeWidth={1} />返回客製化方案</Link>
      <div className="custom-form-header-layout">
        <div>
          <p className="editorial-kicker">YOUR DESIGN / LAFLEUR</p>
          <h1>屬於你的設計，從這裡開始</h1>
          <p className="custom-form-plan-label">{planLabel} · 客製需求表單</p>
        </div>
        <p className="custom-form-header-note">從喜歡的色彩，到配戴時的小細節，<br />讓我們多認識一點你的想法。</p>
      </div>
    </header>
  );
}
