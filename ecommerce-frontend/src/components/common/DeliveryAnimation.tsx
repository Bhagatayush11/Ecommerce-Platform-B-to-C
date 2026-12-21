import { Lottie, LottieDisplay, LottieError, LottieLoading } from "lottie-react";

export function DeliveryAnimation() {
  return (
    <Lottie
      autoplay
      className="relative size-full"
      loop
      renderer="svg"
      rendererSettings={{ preserveAspectRatio: "xMidYMid meet" }}
      src="/animations/Scene.json"
    >
      <LottieDisplay
        aria-label="Delivery scooter animation"
        as="div"
        className="size-full"
        role="img"
      />
      <LottieLoading
        className="absolute inset-0 flex items-center justify-center"
        showAfter={500}
      >
        <span className="sr-only">Loading delivery animation</span>
      </LottieLoading>
      <LottieError
        className="absolute inset-0 flex items-center justify-center rounded-full bg-emerald-950/60 p-4 text-center text-xs text-emerald-50"
        role="alert"
      >
        Delivery animation unavailable
      </LottieError>
    </Lottie>
  );
}
