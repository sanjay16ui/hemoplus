"use client";

export default function LandingBackgroundVideo() {
  return (
    <video
      className="pointer-events-none fixed inset-0 -z-20 h-full w-full object-cover"
      src="/background.mp4"
      autoPlay
      muted
      loop
      playsInline
    />
  );
}
