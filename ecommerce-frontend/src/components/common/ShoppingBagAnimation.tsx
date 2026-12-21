import lottie from "lottie-web";
import { useEffect, useRef } from "react";

interface ShoppingBagAnimationProps {
  className: string;
}

export function ShoppingBagAnimation({
  className,
}: ShoppingBagAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const animation = lottie.loadAnimation({
      container: containerRef.current,
      renderer: "svg",
      loop: true,
      autoplay: true,
      path: "/animations/ShoppingBag.json",
    });

    return () => animation.destroy();
  }, []);

  return <div aria-hidden="true" className={className} ref={containerRef} />;
}
