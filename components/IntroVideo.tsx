"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export default function IntroVideo() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [fading, setFading] = useState(false);
  const [muted, setMuted] = useState(true);
  const advanced = useRef(false);

  function advance() {
    if (advanced.current) return;
    advanced.current = true;
    setFading(true);
    setTimeout(() => router.push("/welcome"), 500);
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black transition-opacity duration-500 ${
        fading ? "opacity-0" : "opacity-100"
      }`}
    >
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        src="/intro.mp4"
        autoPlay
        muted
        playsInline
        onEnded={advance}
      />
      <div className="absolute bottom-8 right-8 flex items-center gap-3">
        <button
          type="button"
          onClick={toggleMute}
          className="rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-white/20"
        >
          {muted ? "Unmute" : "Mute"}
        </button>
        <button
          type="button"
          onClick={advance}
          className="rounded-full border border-white/30 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur transition hover:bg-white/20"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
