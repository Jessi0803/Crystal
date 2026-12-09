// 日日好日 — Energy Quiz Page
// Design: Vacanza-inspired minimal quiz
import { useEffect, useRef, useState } from "react";
import { LineIcon } from "@/components/LineIcon";
import { Link, useLocation } from "wouter";
import { ArrowRight, Check, RotateCcw, ShoppingBag } from "lucide-react";
import { quizQuestions, categoryResultMap, products } from "@/lib/data";
import { useCart } from "@/contexts/CartContext";
import { getQuickCartActionLabel, requiresCustomFormBeforeCart, requiresDetailSelectionBeforeCart } from "@/lib/productOptions";
import { toast } from "sonner";

const questionPhotos = [
  "/images/editorial/quiz-feeling-pexels-16076258.jpg",
  "/images/editorial/quiz-wishes-pexels-13580662.jpg",
  "/images/editorial/quiz-colour-pexels-4040640.jpg",
];

export default function Quiz() {
  const [currentStep, setCurrentStep] = useState(0); // 0=intro, 1-3=questions, 4=result
  const [answers, setAnswers] = useState<string[]>([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const { addToCart } = useCart();
  const [, setLocation] = useLocation();

  const totalSteps = quizQuestions.length;
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentStep === 0) return;
    stageRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    stageRef.current?.querySelector<HTMLHeadingElement>("h2")?.focus({ preventScroll: true });
  }, [currentStep]);

  const handleAnswer = (value: string) => setSelectedOption(value);

  const handleNext = () => {
    if (!selectedOption) return;
    const newAnswers = [...answers, selectedOption];
    setAnswers(newAnswers);
    setSelectedOption(null);
    if (currentStep < totalSteps) setCurrentStep(currentStep + 1);
    if (currentStep === totalSteps) setCurrentStep(totalSteps + 1);
  };

  const getResult = () => {
    const counts: Record<string, number> = {};
    answers.forEach((a) => { counts[a] = (counts[a] || 0) + 1; });
    const topCategory = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "healing";
    return products.find((p) => p.id === categoryResultMap[topCategory]);
  };

  const handleReset = () => { setCurrentStep(0); setAnswers([]); setSelectedOption(null); };

  const resultProduct = currentStep === totalSteps + 1 ? getResult() : null;

  const handleAddToCart = () => {
    if (resultProduct) {
      if (requiresDetailSelectionBeforeCart(resultProduct)) {
        toast.message(
          requiresCustomFormBeforeCart(resultProduct)
            ? "請先填寫客製化諮詢表單"
            : "請先選擇手圍、鬆緊度與扣件類型"
        );
        setLocation(`/products/${resultProduct.id}`);
        return;
      }
      addToCart(resultProduct);
      toast.success(`已加入購物袋：${resultProduct.name}`);
    }
  };

  return (
    <div className="quiz-page quiz-editorial min-h-screen bg-white page-enter">

      {/* Page Header */}
      <div className="quiz-page-heading border-b border-sf-line py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] mx-auto">
          <p className="eyebrow mb-2">ENERGY QUIZ</p>
          <h1 className="heading-lg">能量水晶測驗</h1>
        </div>
      </div>

      <div ref={stageRef} className={`quiz-content quiz-stage-${currentStep === 0 ? "intro" : currentStep <= totalSteps ? "question" : "result"} max-w-2xl mx-auto px-4 sm:px-6 py-16`}>

        {/* Intro */}
        {currentStep === 0 && (
          <div className="quiz-editorial-intro">
            <figure className="quiz-editorial-photo">
              <img src="/images/editorial/quiz-intro-pexels-6806695.jpg" alt="窗邊自然光下的天然水晶簇" />
              <figcaption>LIGHT / COLOUR / INTUITION</figcaption>
            </figure>
            <div className="quiz-editorial-intro-copy">
              <p className="quiz-kicker">A MOMENT TO LISTEN</p>
              <h2>留一點時間，<br />聽見此刻的自己</h2>
              <p className="quiz-editorial-description">從心情、色彩與日常期待出發，<br />探索與你相呼應的水晶。</p>
              <p className="quiz-editorial-duration">約 30 秒 / 3 個問題</p>
              <button onClick={() => setCurrentStep(1)} className="quiz-editorial-next">
                開始測驗 <ArrowRight size={18} strokeWidth={1.2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Questions */}
        {currentStep >= 1 && currentStep <= totalSteps && (
          <div className="quiz-editorial-question" key={currentStep}>
            <figure className="quiz-question-photo">
              <img src={questionPhotos[currentStep - 1]} alt="" />
              <figcaption>0{currentStep} / {currentStep === 1 ? "FEELING" : currentStep === 2 ? "WISHES" : "COLOUR"}</figcaption>
            </figure>
            <div className="quiz-question-panel">
            {/* Progress */}
            <div className="quiz-progress mb-10" role="progressbar" aria-label="測驗進度" aria-valuemin={0} aria-valuemax={totalSteps} aria-valuenow={currentStep}>
              <div className="flex items-center justify-between mb-3">
                <span className="eyebrow">問題 {currentStep} / {totalSteps}</span>
                <span className="eyebrow">跟著直覺選擇</span>
              </div>
              <div className="quiz-progress-track h-px bg-sf-cream relative">
                <div
                  className="absolute top-0 left-0 h-px bg-sf-accent transition-all duration-500"
                  style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                />
              </div>
            </div>

            {/* Question */}
            <h2 className="quiz-question-title heading-lg mb-8 text-center" tabIndex={-1}>
              {quizQuestions[currentStep - 1].question}
            </h2>

            {/* Options */}
            <div className="quiz-options" aria-label="選擇你的答案">
              {quizQuestions[currentStep - 1].options.map((option, index) => (
                <button
                  key={option.value}
                  onClick={() => handleAnswer(option.value)}
                  aria-pressed={selectedOption === option.value}
                  className={`quiz-option rounded-lg p-6 text-left border transition-all duration-200 ${
                    selectedOption === option.value
                      ? "border-sf-accent bg-sf-selected"
                      : "border-sf-line bg-white hover:border-sf-accent/50"
                  }`}
                >
                  <span className="quiz-option-number" aria-hidden="true">0{index + 1}</span>
                  <div className="quiz-option-icon mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-sf-selected text-sf-accent">
                    <LineIcon name={option.icon} className={option.icon.startsWith("swatch:") ? "h-5 w-5" : "h-[18px] w-[18px]"} />
                  </div>
                  <p className="text-sm font-body font-light text-sf-text leading-relaxed">
                    {option.text}
                  </p>
                  <span className="quiz-option-check" aria-hidden="true">{selectedOption === option.value && <Check size={13} strokeWidth={1.5} />}</span>
                </button>
              ))}
            </div>

            <div className="quiz-question-footer">
              <button
                onClick={handleNext}
                disabled={!selectedOption}
                className="quiz-editorial-next"
              >
                {currentStep === totalSteps ? "查看結果" : "下一題"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            </div>
          </div>
        )}

        {/* Result */}
        {currentStep === totalSteps + 1 && resultProduct && (
          <div className="quiz-result">
            <div className="quiz-result-heading">
              <p className="quiz-kicker">YOUR CRYSTAL MATCH</p>
              <h2 tabIndex={-1} className="heading-lg mb-2">此刻，與你相呼應</h2>

            </div>

            {/* Result Card */}
            <div className="quiz-result-card border border-sf-line mb-8">
              <div className="quiz-result-photo aspect-video overflow-hidden bg-sf-cream">
                <img
                  src={resultProduct.image}
                  alt={resultProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="quiz-result-copy p-6">
                <p className="quiz-kicker">A LITTLE EVERYDAY COMPANION</p>
                <div className="tag-scroll mb-3">
                  {resultProduct.tags.map((tag) => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
                <h3 className="text-2xl font-light tracking-[0.06em] text-sf-ink mb-2" style={{fontFamily: "'Noto Serif TC', 'Noto Sans TC', serif"}}>
                  {resultProduct.name}
                </h3>
                <p className="quiz-result-materials">{resultProduct.crystalType}</p>
                <p className="text-sm font-body font-light text-sf-text leading-relaxed mb-5">
                  {resultProduct.story.length > 120 ? `${resultProduct.story.slice(0, 120)}…` : resultProduct.story}
                </p>
                <div className="quiz-result-purchase flex items-center justify-between border-t border-sf-line pt-5">
                  <span className="text-2xl font-medium text-sf-ink" style={{fontFamily: "'Noto Sans TC', 'Helvetica Neue', Helvetica, Arial, sans-serif"}}>
                    NT$ {resultProduct.price.toLocaleString()}
                  </span>
                  <div className="flex gap-3">
                    <Link href={`/products/${resultProduct.id}`} className="btn-outline text-xs py-2.5 px-4">了解更多</Link>
                    <button onClick={handleAddToCart} className="btn-primary text-xs py-2.5 px-4">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {getQuickCartActionLabel(resultProduct) ?? "加入購物袋"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={handleReset}
                className="flex items-center justify-center gap-2 text-xs font-body tracking-[0.1em] text-sf-muted hover:text-sf-ink transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重新測驗
              </button>
              <Link href="/products" className="btn-outline text-xs">探索更多水晶</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
