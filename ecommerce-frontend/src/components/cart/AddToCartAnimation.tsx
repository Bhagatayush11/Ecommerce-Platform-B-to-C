import lottie from "lottie-web";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

interface AddToCartAnimationProps {
  open: boolean;
  onComplete: () => void;
}

export function AddToCartAnimation({
  open,
  onComplete,
}: AddToCartAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!open || !containerRef.current) return;

    const anim = lottie.loadAnimation({
      container: containerRef.current,
      renderer: "svg",
      loop: false,
      autoplay: true,
      path: "/animations/add-to-cart-animation.json",
    });

    const handleComplete = () => {
      onCompleteRef.current();
    };

    anim.addEventListener("complete", handleComplete);
    const fallbackTimer = window.setTimeout(handleComplete, 3_000);

    return () => {
      window.clearTimeout(fallbackTimer);
      anim.removeEventListener("complete", handleComplete);
      anim.destroy();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/25 backdrop-blur-[2px]"
      role="status"
    >
      <div className="flex flex-col items-center rounded-3xl border border-slate-200 bg-white px-8 py-6 shadow-2xl shadow-slate-950/15">
        <div className="size-36 sm:size-40" ref={containerRef} />
        <p className="mt-2 text-sm font-semibold text-emerald-950">
          Added to cart!
        </p>
      </div>
    </div>,
    document.body,
  );
}
