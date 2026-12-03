import { BookOpen, CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { AnswerAttempt, Language, SubjectId } from '../shared/types';
import { soundEngine } from '../sounds/soundEngine';

interface MistakeReviewProps {
  subject: SubjectId;
  language: Language;
  correctCount: number;
  wrongCount: number;
  attempts: AnswerAttempt[];
}

interface TextExplanation {
  summary: string;
  steps: string[];
  ruleTip: string;
}

function safeText(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  return fallback;
}

function resolveAttemptText(attempt: AnswerAttempt, lang: Language) {
  const loc = attempt?.localized?.[lang];
  const question = safeText(loc?.text ?? attempt?.text, '—');
  const yourAnswer =
    attempt?.chosenIndex >= 0 && loc?.options?.[attempt.chosenIndex]
      ? safeText(loc.options[attempt.chosenIndex], '—')
      : safeText(attempt?.chosenText, '—');
  const correctAnswer = safeText(
    loc?.options?.[attempt?.correctIndex] ?? attempt?.correctText,
    '—'
  );
  return {
    questionId: safeText(attempt?.questionId, 'q'),
    question,
    yourAnswer,
    correctAnswer,
    correct: Boolean(attempt?.correct),
  };
}

function buildTextExplanation(
  question: string,
  yourAnswer: string,
  correctAnswer: string,
  subjectName: string,
  lang: Language
): TextExplanation {
  const q = question.trim();

  // 1. ax + b = c, x = ?
  const eqMatch = q.match(/(\d+)\s*x\s*\+\s*(\d+)\s*=\s*(\d+)/i);
  if (eqMatch) {
    const a = Number(eqMatch[1]);
    const b = Number(eqMatch[2]);
    const c = Number(eqMatch[3]);
    const rhs = c - b;
    const x = rhs / a;
    if (lang === 'ru') {
      return {
        summary: `Чтобы найти x в уравнении ${a}x + ${b} = ${c}, сначала перенесите ${b} в правую часть, затем разделите на ${a}.`,
        steps: [
          `${a}x = ${c} - ${b} = ${rhs}`,
          `x = ${rhs} ÷ ${a} = ${x}`,
          `Проверка: ${a} × ${x} + ${b} = ${c}. Правильный ответ: ${correctAnswer}.`,
        ],
        ruleTip: `Сначала переносим слагаемое (${c} - ${b}), потом делим на коэффициент при x.`,
      };
    }
    if (lang === 'en') {
      return {
        summary: `To solve ${a}x + ${b} = ${c}, subtract ${b} from both sides first, then divide by ${a}.`,
        steps: [
          `${a}x = ${c} - ${b} = ${rhs}`,
          `x = ${rhs} ÷ ${a} = ${x}`,
          `Check: ${a} × ${x} + ${b} = ${c}. Correct answer: ${correctAnswer}.`,
        ],
        ruleTip: `Isolate ${a}x first (${c} - ${b}), then divide by ${a}.`,
      };
    }
    return {
      summary: `${a}x + ${b} = ${c} tenglamasini yechish uchun avval ${b} ni o'ng tomonga ayirib o'tkazing, so'ng ${a} ga bo'ling.`,
      steps: [
        `${a}x = ${c} - ${b} = ${rhs}`,
        `x = ${rhs} ÷ ${a} = ${x}`,
        `Tekshirish: ${a} × ${x} + ${b} = ${c}. To'g'ri javob: ${correctAnswer}.`,
      ],
      ruleTip: `Avval noma'lumli hadni ajrating (${c} - ${b}), keyin koeffitsiyentga bo'ling.`,
    };
  }

  // 2. a² - b = ?
  const sqMatch = q.match(/(\d+)\s*²\s*-\s*(\d+)/);
  if (sqMatch) {
    const a = Number(sqMatch[1]);
    const b = Number(sqMatch[2]);
    const sq = a * a;
    const res = sq - b;
    if (lang === 'ru') {
      return {
        summary: `Сначала возведите ${a} в квадрат (${a} × ${a}), затем вычтите ${b}.`,
        steps: [`${a}² = ${a} × ${a} = ${sq}`, `${sq} - ${b} = ${res}`],
        ruleTip: `Степень всегда вычисляется раньше вычитания.`,
      };
    }
    if (lang === 'en') {
      return {
        summary: `Square ${a} first (${a} × ${a}), then subtract ${b}.`,
        steps: [`${a}² = ${a} × ${a} = ${sq}`, `${sq} - ${b} = ${res}`],
        ruleTip: `Exponents are always evaluated before subtraction.`,
      };
    }
    return {
      summary: `Avval ${a} sonini kvadratga ko'taring (${a} × ${a}), so'ng ${b} ni ayiring.`,
      steps: [`${a}² = ${a} × ${a} = ${sq}`, `${sq} - ${b} = ${res}`],
      ruleTip: `Daraja amali har doim ayirishdan oldin bajariladi.`,
    };
  }

  // 3. Percentage: "base ning p% i" / "p% от base" / "p% of base"
  const pctMatchUz = q.match(/(\d+)\s+ning\s+(\d+)%/i);
  const pctMatchRuEn = q.match(/(\d+)%\s+(?:от|of)\s+(\d+)/i);
  if (pctMatchUz || pctMatchRuEn) {
    const base = Number(pctMatchUz ? pctMatchUz[1] : pctMatchRuEn![2]);
    const p = Number(pctMatchUz ? pctMatchUz[2] : pctMatchRuEn![1]);
    const onePct = base / 100;
    const ans = (base * p) / 100;
    if (lang === 'ru') {
      return {
        summary: `Чтобы найти ${p}% от числа ${base}, умножьте ${base} на ${p} и разделите на 100.`,
        steps: [
          `1% от ${base} = ${base} ÷ 100 = ${onePct}`,
          `${p}% от ${base} = ${onePct} × ${p} = ${ans}`,
        ],
        ruleTip: `Формула процента: (число × процент) ÷ 100.`,
      };
    }
    if (lang === 'en') {
      return {
        summary: `To find ${p}% of ${base}, multiply ${base} by ${p} and divide by 100.`,
        steps: [
          `1% of ${base} = ${base} ÷ 100 = ${onePct}`,
          `${p}% of ${base} = ${onePct} × ${p} = ${ans}`,
        ],
        ruleTip: `Percentage rule: (base × percent) ÷ 100.`,
      };
    }
    return {
      summary: `${base} sonining ${p}% ini topish uchun ${base} ni ${p} ga ko'paytirib 100 ga bo'ling.`,
      steps: [
        `${base} ning 1% i = ${base} ÷ 100 = ${onePct}`,
        `${base} ning ${p}% i = ${onePct} × ${p} = ${ans}`,
      ],
      ruleTip: `Foiz topish formulasi: (son × foiz) ÷ 100.`,
    };
  }

  // 4. a × b + c = ?
  const mulAddMatch = q.match(/(\d+)\s*[×*]\s*(\d+)\s*\+\s*(\d+)/);
  if (mulAddMatch) {
    const a = Number(mulAddMatch[1]);
    const b = Number(mulAddMatch[2]);
    const c = Number(mulAddMatch[3]);
    const prod = a * b;
    const ans = prod + c;
    if (lang === 'ru') {
      return {
        summary: `По порядку действий сначала выполняется умножение (${a} × ${b}), затем сложение (+ ${c}).`,
        steps: [`${a} × ${b} = ${prod}`, `${prod} + ${c} = ${ans}`],
        ruleTip: `Умножение и деление всегда выполняются раньше сложения.`,
      };
    }
    if (lang === 'en') {
      return {
        summary: `By order of operations, multiply first (${a} × ${b}), then add ${c}.`,
        steps: [`${a} × ${b} = ${prod}`, `${prod} + ${c} = ${ans}`],
        ruleTip: `Multiplication always comes before addition.`,
      };
    }
    return {
      summary: `Amallar tartibiga ko'ra avval ko'paytirish (${a} × ${b}), keyin qo'shish (+ ${c}) bajariladi.`,
      steps: [`${a} × ${b} = ${prod}`, `${prod} + ${c} = ${ans}`],
      ruleTip: `Ko'paytirish har doim qo'shishdan oldin bajariladi.`,
    };
  }

  // 5. Simple a op b = ?
  const simpleMatch = q.match(/(\d+)\s*([+\-×÷*/])\s*(\d+)\s*=/);
  if (simpleMatch) {
    const a = Number(simpleMatch[1]);
    const op = simpleMatch[2];
    const b = Number(simpleMatch[3]);

    if (op === '×' || op === '*') {
      const ans = a * b;
      const tens = Math.floor(a / 10) * 10;
      const ones = a % 10;
      const splitSteps =
        a >= 10 && ones > 0
          ? lang === 'ru'
            ? [
                `Разложим ${a} = ${tens} + ${ones}`,
                `(${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b}`,
                `${tens * b} + ${ones * b} = ${ans}`,
              ]
            : lang === 'en'
              ? [
                  `Split ${a} into ${tens} + ${ones}`,
                  `(${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b}`,
                  `${tens * b} + ${ones * b} = ${ans}`,
                ]
              : [
                  `${a} sonini ${tens} + ${ones} ko'rinishida ajratamiz`,
                  `(${tens} × ${b}) + (${ones} × ${b}) = ${tens * b} + ${ones * b}`,
                  `${tens * b} + ${ones * b} = ${ans}`,
                ]
          : [`${a} × ${b} = ${ans}`];

      return {
        summary:
          lang === 'ru'
            ? `Вы выбрали ${yourAnswer}, но правильное произведение ${a} × ${b} равно ${ans}.`
            : lang === 'en'
              ? `You chose ${yourAnswer}, whereas ${a} × ${b} equals ${ans}.`
              : `Siz ${yourAnswer} javobini tanladingiz, lekin ${a} × ${b} ko'paytmasi ${ans} ga teng.`,
        steps: splitSteps,
        ruleTip:
          a >= 10 && ones > 0
            ? `${a} × ${b} = (${tens} × ${b}) + (${ones} × ${b})`
            : `${a} × ${b} = ${ans}`,
      };
    }

    if (op === '÷' || op === '/') {
      const ans = a / b;
      return {
        summary:
          lang === 'ru'
            ? `При делении ${a} на ${b} получаем ${ans}, так как ${b} × ${ans} = ${a}.`
            : lang === 'en'
              ? `Dividing ${a} by ${b} gives ${ans}, because ${b} × ${ans} = ${a}.`
              : `${a} ni ${b} ga bo'lganda ${ans} chiqadi, chunki ${b} × ${ans} = ${a}.`,
        steps: [
          `${a} ÷ ${b} = ${ans}`,
          lang === 'ru'
            ? `Проверка умножением: ${b} × ${ans} = ${a}`
            : lang === 'en'
              ? `Check by multiplying: ${b} × ${ans} = ${a}`
              : `Ko'paytirish bilan tekshirish: ${b} × ${ans} = ${a}`,
        ],
        ruleTip: `${a} ÷ ${b} = ${ans} ⇔ ${b} × ${ans} = ${a}`,
      };
    }

    if (op === '+') {
      const ans = a + b;
      return {
        summary:
          lang === 'ru'
            ? `Сумма чисел ${a} и ${b} равна ${ans} (ваш ответ был ${yourAnswer}).`
            : lang === 'en'
              ? `The sum of ${a} and ${b} is ${ans} (you selected ${yourAnswer}).`
              : `${a} va ${b} sonlarining yig'indisi ${ans} ga teng (siz ${yourAnswer} belgiladingiz).`,
        steps: [`${a} + ${b} = ${ans}`],
        ruleTip: `${a} + ${b} = ${ans}`,
      };
    }

    if (op === '-') {
      const ans = a - b;
      return {
        summary:
          lang === 'ru'
            ? `Разность ${a} и ${b} равна ${ans} (ваш ответ был ${yourAnswer}).`
            : lang === 'en'
              ? `Subtracting ${b} from ${a} gives ${ans} (you selected ${yourAnswer}).`
              : `${a} dan ${b} ni ayirganda ${ans} hosil bo'ladi (siz ${yourAnswer} belgiladingiz).`,
        steps: [
          `${a} - ${b} = ${ans}`,
          lang === 'ru'
            ? `Проверка: ${ans} + ${b} = ${a}`
            : lang === 'en'
              ? `Check: ${ans} + ${b} = ${a}`
              : `Tekshirish: ${ans} + ${b} = ${a}`,
        ],
        ruleTip: `${a} - ${b} = ${ans}`,
      };
    }
  }

  // Fallback clear written explanation for all other subjects / question formats
  if (lang === 'ru') {
    return {
      summary: `В этом вопросе по предмету «${subjectName}» вы выбрали «${yourAnswer}», однако верный вариант — «${correctAnswer}».`,
      steps: [
        `Ваш выбор: ${yourAnswer}`,
        `Правильный ответ: ${correctAnswer}`,
      ],
      ruleTip: `Запомните правильное соответствие: «${q}» → ${correctAnswer}.`,
    };
  }
  if (lang === 'en') {
    return {
      summary: `For this ${subjectName} question, you selected "${yourAnswer}", whereas the correct answer is "${correctAnswer}".`,
      steps: [
        `Your answer: ${yourAnswer}`,
        `Correct answer: ${correctAnswer}`,
      ],
      ruleTip: `Key takeaway: "${q}" → ${correctAnswer}.`,
    };
  }
  return {
    summary: `"${subjectName}" fanidan ushbu savolda siz "${yourAnswer}" javobini belgiladingiz, to'g'ri javob esa "${correctAnswer}".`,
    steps: [
      `Siz tanlagan javob: ${yourAnswer}`,
      `To'g'ri javob: ${correctAnswer}`,
    ],
    ruleTip: `Eslab qoling: "${q}" → ${correctAnswer}.`,
  };
}

export function MistakeReview({
  subject,
  language,
  correctCount,
  wrongCount,
  attempts,
}: MistakeReviewProps) {
  const t = TRANSLATIONS[language];
  const subjectName = t.subjects[subject]?.name ?? subject;

  const wrongAttempts = useMemo(
    () =>
      (Array.isArray(attempts) ? attempts : [])
        .filter((a) => a && !a.correct)
        .map((a) => resolveAttemptText(a, language)),
    [attempts, language]
  );

  const [selectedWrongIdx, setSelectedWrongIdx] = useState<number | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedWrongIdx(null);
  }, [language, correctCount, wrongCount, subject]);

  useEffect(() => {
    if (selectedWrongIdx !== null && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedWrongIdx]);

  const selectedItem =
    selectedWrongIdx !== null ? wrongAttempts[selectedWrongIdx] ?? null : null;

  const explanation = useMemo(() => {
    if (!selectedItem) return null;
    return buildTextExplanation(
      selectedItem.question,
      selectedItem.yourAnswer,
      selectedItem.correctAnswer,
      subjectName,
      language
    );
  }, [selectedItem, subjectName, language]);

  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
      {/* Header & Right/Wrong Summary */}
      <div className="border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900 px-5 py-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/15 text-blue-600 dark:text-sky-400">
          <ClipboardCheck className="h-7 w-7" />
        </div>

        <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
          {t.aiTutorTitle}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
          {t.aiTutorSubtitle}
        </p>

        {/* Exact Right vs Wrong Counter Bar */}
        <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-3 sm:gap-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-5 py-2.5 shadow-xs">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {subjectName}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {correctCount} {t.aiRightCount}
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold tabular-nums text-red-600 dark:text-red-400">
            <XCircle className="h-4 w-4" />
            <span>
              {wrongCount} {t.aiWrongCount}
            </span>
          </span>
        </div>
      </div>

      {/* Main Body */}
      <div className="p-4 sm:p-6 space-y-5">
        {wrongAttempts.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 text-center">
            <p className="font-display text-lg font-extrabold text-emerald-800 dark:text-emerald-200">
              {t.aiPerfectTitle}
            </p>
            <p className="mt-1 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
              {t.aiPerfectDesc}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Clickable Wrong Numbers / Questions Grid */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
                <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  {t.aiWrongListTitle} ({wrongAttempts.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.aiWrongListHint}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {wrongAttempts.map((item, idx) => {
                  const isActive = selectedWrongIdx === idx;
                  return (
                    <button
                      key={`${item.questionId}_${idx}`}
                      type="button"
                      onClick={() => {
                        try {
                          soundEngine.click();
                        } catch {
                          // Ignore WebAudio failure
                        }
                        setSelectedWrongIdx((prev) => (prev === idx ? null : idx));
                      }}
                      className={`group flex items-start gap-3 rounded-2xl border-2 p-3 sm:p-3.5 text-left transition-all cursor-pointer ${
                        isActive
                          ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-blue-400 dark:hover:border-blue-600'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-extrabold tabular-nums ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-red-500/15 text-red-600 dark:text-red-400'
                        }`}
                      >
                        #{idx + 1}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                          {item.question}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold">
                          <span className="text-red-600 dark:text-red-400">
                            ✕ {item.yourAnswer}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400">
                            ✓ {item.correctAnswer}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold shrink-0 transition-colors ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 group-hover:border-blue-400'
                        }`}
                      >
                        <BookOpen className="h-3 w-3" />
                        <span>{t.aiExplainThisBtn}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instant Written Text Explanation Card */}
            {selectedWrongIdx !== null && selectedItem && explanation && (
              <div
                ref={detailRef}
                className="pt-3 border-t border-slate-200 dark:border-slate-800"
              >
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-950/75 p-4 sm:p-5 space-y-3.5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-blue-600 dark:text-sky-400">
                      <BookOpen className="h-4 w-4 shrink-0" />
                      <span>{t.aiModeWritten}</span>
                    </div>
                    <span className="rounded-lg bg-blue-600/10 dark:bg-sky-500/15 px-2.5 py-0.5 font-mono text-xs font-extrabold text-blue-700 dark:text-sky-300">
                      #{selectedWrongIdx + 1}
                    </span>
                  </div>

                  <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {selectedItem.question}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                    <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-red-800 dark:text-red-200 flex items-center gap-2">
                      <XCircle className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold opacity-80">
                          {t.aiYourAnswerLabel}:
                        </span>
                        <span className="font-bold break-words">{selectedItem.yourAnswer}</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold opacity-80">
                          {t.aiCorrectAnswerLabel}:
                        </span>
                        <span className="font-bold break-words">
                          {selectedItem.correctAnswer}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15px] text-slate-800 dark:text-slate-100 leading-relaxed font-medium">
                    {explanation.summary}
                  </p>

                  {explanation.steps.length > 0 && (
                    <ol className="space-y-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 p-3.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                      {explanation.steps.map((stepText, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sky-500/15 font-mono text-[11px] font-extrabold text-sky-600 dark:text-sky-400">
                            {idx + 1}
                          </span>
                          <span>{stepText}</span>
                        </li>
                      ))}
                    </ol>
                  )}

                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                    <strong className="font-bold">{t.aiRuleTipLabel}:</strong>{' '}
                    {explanation.ruleTip}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
