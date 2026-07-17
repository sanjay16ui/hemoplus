"use client";

export default function DashboardBackgroundVideo() {
  return (
    <>
      <video
        className="pointer-events-none fixed inset-0 -z-20 h-full w-full object-cover"
        src="/bg.mp4"
        autoPlay
        muted
        loop
        playsInline
      />
      {/* Keeps header text and page chrome legible over the moving video.
          The dashboard's cards/panels are already opaque, so this mainly
          covers the loose text and gaps between them. */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-white/80 dark:bg-zinc-950/80" />
    </>
  );
}
