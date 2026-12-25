"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";

import {
  PHASES_DATA,
  MASTER_PLAYLIST,
  formatTime,
} from "@/data/wedding-data";

export default function WeddingMusicPlayer() {
  // Playback state
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(0); // Bắt đầu từ bài 1: Until I Found You
  const [currentSeconds, setCurrentSeconds] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activePhaseId, setActivePhaseId] = useState<number>(1);

  // Volume & controls
  const [volume, setVolume] = useState<number>(85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const currentSong = MASTER_PLAYLIST[currentTrackIndex] || MASTER_PLAYLIST[0];
  const progressPercent = Math.min(
    100,
    (currentSeconds / currentSong.durationSec) * 100
  );

  // Đồng bộ trạng thái phát / tạm dừng với thẻ Audio thật
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn("Autoplay policy or playback blocked until user gesture:", err);
        });
      }
    } else {
      audio.pause();
    }
  }, [isPlaying, currentTrackIndex]);

  // Đồng bộ âm lượng và trạng thái tắt tiếng (mute) với thẻ Audio thật
  useEffect(() => {
    if (audioRef.current && !isFadingOut) {
      audioRef.current.volume = isMuted ? 0 : volume / 100;
    }
  }, [volume, isMuted, isFadingOut]);

  // Lắng nghe cập nhật thời gian từ thẻ Audio để thanh tiến độ di chuyển chuẩn xác
  const handleAudioTimeUpdate = () => {
    if (audioRef.current && !isFadingOut) {
      setCurrentSeconds(Math.floor(audioRef.current.currentTime));
    }
  };

  // Tự động chuyển bài kế tiếp khi bài hát kết thúc (tự động lặp lại toàn bộ danh sách)
  const handleAudioEnded = () => {
    handleNextSong();
  };

  // Toggle Play / Pause
  const togglePlayPause = () => {
    setIsPlaying(!isPlaying);
  };

  // Chuyển sang bài tiếp theo (tự động quay lại bài đầu tiên khi hết playlist)
  const handleNextSong = () => {
    const nextIndex = (currentTrackIndex + 1) % MASTER_PLAYLIST.length;
    setCurrentTrackIndex(nextIndex);
    const nextSong = MASTER_PLAYLIST[nextIndex];
    setActivePhaseId(parseInt(nextSong.phaseNumber, 10));
    setCurrentSeconds(0);
    setIsPlaying(true);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  // Quay lại bài trước đó (quay về cuối danh sách nếu đang ở bài đầu)
  const handlePrevSong = () => {
    const prevIndex =
      (currentTrackIndex - 1 + MASTER_PLAYLIST.length) % MASTER_PLAYLIST.length;
    setCurrentTrackIndex(prevIndex);
    const prevSong = MASTER_PLAYLIST[prevIndex];
    setActivePhaseId(parseInt(prevSong.phaseNumber, 10));
    setCurrentSeconds(0);
    setIsPlaying(true);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  };

  // Chọn một bài hát cụ thể từ danh sách các giai đoạn
  const handleSelectSong = (songTitle: string, phaseId: number) => {
    const idx = MASTER_PLAYLIST.findIndex((s) => s.title === songTitle);
    if (idx !== -1) {
      setCurrentTrackIndex(idx);
      setActivePhaseId(phaseId);
      setCurrentSeconds(0);
      setIsPlaying(true);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
  };

  // Kích hoạt nhanh khoảnh khắc cao trào
  const handleTriggerMoment = (songName: string) => {
    const query = songName.toLowerCase();
    const idx = MASTER_PLAYLIST.findIndex((s) =>
      s.title.toLowerCase().includes(query)
    );
    if (idx !== -1) {
      setCurrentTrackIndex(idx);
      setActivePhaseId(parseInt(MASTER_PLAYLIST[idx].phaseNumber, 10));
      setCurrentSeconds(0);
      setIsPlaying(true);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }

    if (typeof window !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(50);
    }
  };

  // Kích hoạt toàn bộ giai đoạn
  const handleActivatePhase = (phaseId: number) => {
    setActivePhaseId(phaseId);
    const firstSongInPhaseIdx = MASTER_PLAYLIST.findIndex(
      (s) => parseInt(s.phaseNumber, 10) === phaseId
    );
    if (firstSongInPhaseIdx !== -1) {
      setCurrentTrackIndex(firstSongInPhaseIdx);
      setCurrentSeconds(0);
      setIsPlaying(true);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
      }
    }
  };

  // Hạ nhạc êm dịu (fade-out) trong 3s
  const handleFadeOut = () => {
    if (isFadingOut) return;
    setIsFadingOut(true);

    const startVolume = audioRef.current ? audioRef.current.volume : volume / 100;
    const fadeSteps = 15;
    const stepDuration = 3000 / fadeSteps;
    let step = 0;

    if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);

    fadeIntervalRef.current = setInterval(() => {
      step++;
      const factor = Math.max(0, 1 - step / fadeSteps);
      if (audioRef.current) {
        audioRef.current.volume = (isMuted ? 0 : startVolume) * factor;
      }
      if (step >= fadeSteps) {
        if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
        setIsPlaying(false);
        setIsFadingOut(false);
        if (audioRef.current) {
          audioRef.current.volume = isMuted ? 0 : volume / 100;
        }
      }
    }, stepDuration);
  };

  // Tua nhạc khi bấm vào thanh tiến trình
  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.min(1, Math.max(0, clickX / rect.width));
    const targetSeconds = Math.floor(ratio * currentSong.durationSec);
    setCurrentSeconds(targetSeconds);
    if (audioRef.current) {
      audioRef.current.currentTime = targetSeconds;
    }
  };

  const currentPhaseObj = PHASES_DATA.find((p) => p.id === activePhaseId);

  return (
    <div className="bg-background font-body-md text-on-surface antialiased min-h-screen flex flex-col select-none">
      {/* Thẻ Audio thật điều khiển phát nhạc trực tiếp cho toàn bộ ứng dụng */}
      <audio
        ref={audioRef}
        src={currentSong.audioUrl}
        preload="auto"
        onTimeUpdate={handleAudioTimeUpdate}
        onEnded={handleAudioEnded}
      />
      {/* ============================================================== */}
      {/* DJ CONTROLLER VIEW (BẢNG ĐIỀU PHỐI ÂM NHẠC LỄ THÀNH HÔN)       */}
      {/* ============================================================== */}
          {/* HEADER */}
          <header className="fixed top-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-xl shadow-[0_1px_8px_rgba(212,163,89,0.08)]">
            <div className="h-16 sm:h-20 w-full px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4 border-b border-surface-container-high/80">
              {/* Logo & Names */}
              <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-secondary-fixed/50 via-primary-fixed/40 to-surface-container-lowest flex items-center justify-center shadow-sm border border-white/60 shrink-0">
                  <span className="material-symbols-outlined text-primary text-[18px] sm:text-[20px]">
                    favorite
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <span className="font-headline-sm text-sm sm:text-base lg:text-[18px] text-on-surface font-semibold tracking-tight truncate">
                      Hà Phương &amp; Mai Phương
                    </span>
                    <span className="hidden xs:inline-block px-1.5 sm:px-2 py-0.5 rounded-full bg-secondary-fixed/50 font-label-sm text-secondary font-semibold uppercase tracking-wider text-[9px] sm:text-[10px] shrink-0">
                      LỄ THÀNH HÔN
                    </span>
                  </div>
                  <p className="hidden md:flex font-label-md text-on-surface-variant items-center gap-1.5 text-xs truncate">
                    <span className="material-symbols-outlined text-[13px] text-secondary shrink-0">
                      library_music
                    </span>
                    <span className="truncate">
                      Hệ Thống Điều Khiển Âm Nhạc Lễ Thành Hôn
                    </span>
                  </p>
                </div>
              </div>

              {/* Desktop/Tablet Live Status Pill */}
              <div className="hidden md:flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-tertiary-fixed/40 border border-tertiary/20 text-on-tertiary-fixed-variant shrink-0">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-tertiary"></span>
                  </span>
                  <span className="font-label-md font-semibold text-xs tracking-wide truncate">
                    Đang phát: Giai Đoạn {currentPhaseObj?.number || "01"} -{" "}
                    {currentPhaseObj?.title || "Đón Khách"}
                  </span>
                </div>
              </div>

              {/* Right Controls: Volume */}
              <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                {/* Volume Control Box */}
                <div className="flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1 sm:py-1.5 bg-surface-container-low/90 rounded-xl border border-surface-container-high/60 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className="flex items-center justify-center text-primary cursor-pointer hover:opacity-80 transition-opacity"
                    title={isMuted ? "Bật âm thanh" : "Tắt tiếng"}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isMuted || volume === 0 ? "volume_off" : "volume_up"}
                    </span>
                  </button>

                  <input
                    aria-label="Volume Slider"
                    className="w-12 xs:w-16 sm:w-20 h-1.5 accent-primary bg-surface-container-high rounded-full cursor-pointer"
                    max="100"
                    min="0"
                    type="range"
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      setVolume(Number(e.target.value));
                      if (isMuted) setIsMuted(false);
                    }}
                  />

                  <button
                    className={`hidden sm:inline-block px-2 py-0.5 rounded-md font-label-sm text-[11px] font-semibold border border-surface-container-high transition-colors shadow-2xs cursor-pointer ${
                      isMuted
                        ? "bg-primary text-on-primary border-primary"
                        : "bg-surface-container-lowest text-on-surface-variant hover:text-on-surface"
                    }`}
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                  >
                    {isMuted ? "Unmute" : "Mute"}
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* MAIN DASHBOARD CONTENT */}
          <main className="w-full pt-20 sm:pt-24 lg:pt-28 bg-background min-h-screen">
            <div className="flex flex-col w-full">
              <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6 sm:space-y-8">
                {/* BANNER TRẠNG THÁI HÔN LỄ & GIAI ĐOẠN ĐANG PHÁT */}
                <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-6 lg:p-8 shadow-[0_10px_35px_rgba(212,163,89,0.08)] relative overflow-hidden">
                  <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-secondary-fixed/30 blur-3xl pointer-events-none"></div>
                  <div className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-primary-fixed/40 blur-3xl pointer-events-none"></div>
                  <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
                    <div className="space-y-1.5 sm:space-y-2">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-container font-label-md text-[11px] sm:text-label-md font-semibold tracking-wider uppercase shadow-sm">
                          <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
                          Đang diễn ra trực tiếp
                        </span>
                        <span className="font-label-md text-xs sm:text-label-md text-on-surface-variant flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px] sm:text-[16px] text-primary">
                            calendar_today
                          </span>{" "}
                          Thứ Bảy, 02/01/2027 • 08:00 - 12:00 • Grand Ballroom
                        </span>
                      </div>

                      <h1 className="font-headline-lg text-2xl sm:text-3xl lg:text-headline-lg text-on-surface font-semibold tracking-tight leading-snug">
                        Lễ Thành Hôn Hà Phương &amp; Mai Phương
                      </h1>

                      <div className="font-title-md text-sm sm:text-base lg:text-title-md text-primary font-medium flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span>Bản giao hưởng ngày đính ước</span>
                        <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-secondary"></span>
                        <span className="text-on-surface-variant font-normal">
                          Hệ thống điều khiển nhạc nghi lễ
                        </span>
                      </div>
                    </div>

                    {/* NOW PLAYING SUMMARY BADGE */}
                    <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-primary/10 border border-primary/20 text-primary shrink-0">
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
                      </span>
                      <div className="text-xs sm:text-sm">
                        <span className="font-bold">
                          Bài {currentTrackIndex + 1}/{MASTER_PLAYLIST.length}:
                        </span>{" "}
                        <span className="font-medium text-on-surface">
                          {currentSong.title}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* KHU VỰC TRÌNH PHÁT NHẠC CHÍNH (NOW PLAYING CONTROLLER) */}
                <div className="bg-surface-container-lowest rounded-2xl p-4 sm:p-6 lg:p-10 shadow-[0_12px_40px_rgba(212,163,89,0.12)] relative overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                    {/* Đĩa Than Hoa Cỏ Lãng Mạn */}
                    <div className="lg:col-span-4 flex flex-col items-center justify-center text-center">
                      <div className="relative w-44 h-44 sm:w-56 sm:h-56 lg:w-64 lg:h-64 rounded-full bg-surface-container-low shadow-[0_10px_35px_rgba(156,62,84,0.15)] flex items-center justify-center p-2.5 sm:p-3">
                        {/* Vòng hào quang đĩa xoay */}
                        <div
                          id="vinyl-disc"
                          className="w-full h-full rounded-full bg-gradient-to-tr from-[#fbf8f5] via-[#f7e6e9] to-[#faf0e6] p-1.5 sm:p-2 flex items-center justify-center shadow-inner animate-spin-slow"
                          style={{
                            animationPlayState: isPlaying ? "running" : "paused",
                          }}
                        >
                          <div className="w-full h-full rounded-full bg-surface-container-lowest flex items-center justify-center p-2 sm:p-2.5 shadow-sm relative overflow-hidden">
                            <Image
                              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDs90MSzget3KZTIKZfoFFosqoo5OVi4aYAH_Zavl6OLWoB6b9C0FQRBhXOxYVIP7aasS4_mMch7QyKjxlMKLetzjrTCWNP-ZvD-Wd5sePGy4K5bhihb6Wt8zECtKss4KABwk1B_LThFGdezZCDHZm7CSFFJMk5lfiWRE-d4ETiFjdMCMZ9TaAedx0qZNXiRmVsjHGGDPGg2xntwIVKA-HhXdtlUXC6-YFPRmVT_TwnTDIneX2e3MRa"
                              alt="Chic romantic vinyl album artwork with soft blush pink watercolor roses, ivory peonies, gold champagne dust, and elegant calligraphy for Ha Phuong and Mai Phuong wedding"
                              width={256}
                              height={256}
                              className="w-full h-full rounded-full object-cover"
                              unoptimized
                            />
                            {/* Tâm đĩa kim loại champagne */}
                            <div className="absolute w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-secondary-fixed flex items-center justify-center shadow-md">
                              <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-surface-container-lowest"></div>
                            </div>
                          </div>
                        </div>

                        {/* Kim đĩa nhạc tượng trưng */}
                        <div className="absolute -top-2 sm:-top-3 right-4 sm:right-6 w-6 sm:w-8 h-12 sm:h-16 pointer-events-none flex flex-col items-center">
                          <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-secondary shadow-md"></div>
                          <div className="w-1 sm:w-1.5 h-9 sm:h-12 bg-secondary/80 rounded-full"></div>
                        </div>
                      </div>

                      <div className="mt-3 sm:mt-4 flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-secondary-fixed/40 text-on-secondary-container font-label-md text-xs sm:text-label-md">
                        <span className="material-symbols-outlined text-[15px] sm:text-[16px] text-secondary">
                          album
                        </span>
                        <span>Chất lượng phòng thu Master • Hi-Res</span>
                      </div>
                    </div>

                    {/* Bảng điều khiển nhạc bài đang phát */}
                    <div className="lg:col-span-8 flex flex-col justify-center space-y-4 sm:space-y-6">
                      <div className="space-y-1.5 sm:space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-md text-[11px] sm:text-label-md font-semibold">
                            <span className="material-symbols-outlined text-[14px] sm:text-[15px]">
                              volume_up
                            </span>
                            ĐANG PHÁT TRÊN LOA CHÍNH
                          </span>
                          <span className="font-label-md text-xs sm:text-label-md text-on-surface-variant font-semibold">
                            BÀI {currentTrackIndex + 1} / {MASTER_PLAYLIST.length}
                          </span>
                        </div>
                        <h2
                          id="current-song-title"
                          className="font-headline-md text-xl sm:text-2xl lg:text-headline-md text-on-surface font-semibold tracking-tight leading-tight"
                        >
                          {currentSong.title}
                        </h2>
                        <p
                          id="current-artist"
                          className="font-title-md text-xs sm:text-sm lg:text-title-md text-on-surface-variant font-normal"
                        >
                          {currentSong.artist} • Giai đoạn {currentSong.phaseNumber}: {currentSong.phaseTitle}
                        </p>
                      </div>

                      {/* Thanh tiến trình bài hát */}
                      <div className="space-y-1.5 sm:space-y-2">
                        <div
                          id="progress-container"
                          className="w-full h-3 sm:h-3.5 bg-surface-container-high rounded-full cursor-pointer relative overflow-hidden group"
                          onClick={handleProgressBarClick}
                          title="Tua đến đoạn này"
                        >
                          <div
                            id="progress-bar"
                            className="h-full bg-gradient-to-r from-primary-container via-primary to-secondary rounded-full transition-all duration-300"
                            style={{ width: `${progressPercent}%` }}
                          ></div>
                        </div>
                        <div className="flex items-center justify-between font-label-md text-xs sm:text-label-md text-on-surface-variant">
                          <span id="time-current">{formatTime(currentSeconds)}</span>
                          <span className="flex items-center gap-1 text-primary font-semibold text-[11px] sm:text-xs">
                            <span className="material-symbols-outlined text-[13px] sm:text-[14px]">
                              graphic_eq
                            </span>
                            <span>
                              Âm lượng: {isMuted ? "0% (Tắt tiếng)" : `${volume}%`}
                            </span>
                          </span>
                          <span id="time-total">{currentSong.duration}</span>
                        </div>
                      </div>

                      {/* Bộ điều khiển phát nhạc TO BẢN - CHỐNG BẤM NHẦM */}
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 pt-1 sm:pt-2">
                        <div className="flex items-center justify-center gap-3 sm:gap-5 w-full sm:w-auto">
                          {/* Nút Bài Trước */}
                          <button
                            id="btn-prev"
                            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
                            title="Bài trước đó"
                            type="button"
                            onClick={handlePrevSong}
                          >
                            <span className="material-symbols-outlined text-[28px] sm:text-[32px]">
                              skip_previous
                            </span>
                          </button>

                          {/* Nút PLAY/PAUSE SIÊU TO NỔI BẬT */}
                          <button
                            id="btn-play-pause"
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-primary hover:bg-[#863346] text-on-primary flex items-center justify-center transition-all shadow-lg sm:shadow-xl active:scale-95 group cursor-pointer"
                            title={isPlaying ? "Tạm dừng" : "Phát nhạc"}
                            type="button"
                            onClick={togglePlayPause}
                          >
                            <span
                              id="play-icon"
                              className="material-symbols-outlined text-[36px] sm:text-[42px] leading-none"
                            >
                              {isPlaying ? "pause" : "play_arrow"}
                            </span>
                          </button>

                          {/* Nút Bài Tiếp Theo */}
                          <button
                            id="btn-next"
                            className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
                            title="Bài kế tiếp"
                            type="button"
                            onClick={handleNextSong}
                          >
                            <span className="material-symbols-outlined text-[28px] sm:text-[32px]">
                              skip_next
                            </span>
                          </button>
                        </div>

                        {/* Nút Hạ Nhạc Mượt (Fade-out 3s) */}
                        <button
                          id="btn-fadeout"
                          className={`w-full sm:w-auto justify-center h-12 sm:h-14 px-4 sm:px-6 rounded-2xl font-label-lg text-xs sm:text-label-lg font-bold flex items-center gap-2.5 transition-all shadow-sm active:scale-95 cursor-pointer ${
                            isFadingOut
                              ? "bg-secondary-fixed text-secondary scale-95"
                              : "bg-surface-container-low hover:bg-secondary-fixed/50 text-secondary"
                          }`}
                          type="button"
                          onClick={handleFadeOut}
                          disabled={isFadingOut}
                        >
                          {isFadingOut ? (
                            <>
                              <span className="material-symbols-outlined text-[20px] sm:text-[24px] animate-spin">
                                autorenew
                              </span>
                              <span>Đang hạ âm lượng 3s...</span>
                            </>
                          ) : (
                            <>
                              <span className="material-symbols-outlined text-[20px] sm:text-[24px]">
                                graphic_eq
                              </span>
                              <span>Chuyển mượt (Fade-out 3s)</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* CỤM NÚT KÍCH HOẠT NHANH KHOẢNH KHẮC VÀNG TRONG LỄ THÀNH HÔN */}
                      <div className="pt-3 sm:pt-4 border-t-0 bg-surface-container-low/60 rounded-2xl p-3 sm:p-5">
                        <div className="flex items-center gap-2 mb-2 sm:mb-3">
                          <span className="material-symbols-outlined text-secondary text-[18px] sm:text-[20px]">
                            stars
                          </span>
                          <span className="font-label-lg text-xs sm:text-label-lg font-bold text-on-surface uppercase tracking-wider">
                            Kích hoạt nhanh khoảnh khắc cao trào
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                          {/* Khoảnh khắc 1 */}
                          <button
                            className="p-3 sm:p-3.5 rounded-xl bg-surface-container-lowest hover:bg-primary hover:text-on-primary text-left transition-all duration-200 shadow-sm group flex flex-col justify-between gap-1.5 sm:gap-2 cursor-pointer"
                            onClick={() =>
                              handleTriggerMoment(
                                "Until I Found You (Violin Ver)"
                              )
                            }
                            type="button"
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-primary-fixed text-primary group-hover:bg-surface-container-lowest group-hover:text-primary flex items-center justify-center font-bold text-xs transition-colors">
                                <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                                  woman
                                </span>
                              </span>
                              <span className="font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant group-hover:text-on-primary/80 font-medium">
                                BẤM KHI RA MẮT
                              </span>
                            </div>
                            <div>
                              <p className="font-title-md text-xs sm:text-body-md font-bold text-on-surface group-hover:text-on-primary leading-tight">
                                Cô dâu ra mắt hai họ
                              </p>
                              <p className="font-body-sm text-[11px] sm:text-body-sm text-on-surface-variant group-hover:text-on-primary/80 truncate">
                                Until I Found You Climax
                              </p>
                            </div>
                          </button>

                          {/* Khoảnh khắc 2 */}
                          <button
                            className="p-3 sm:p-3.5 rounded-xl bg-surface-container-lowest hover:bg-primary hover:text-on-primary text-left transition-all duration-200 shadow-sm group flex flex-col justify-between gap-1.5 sm:gap-2 cursor-pointer"
                            onClick={() =>
                              handleTriggerMoment(
                                "A Thousand Years (Orchestral)"
                              )
                            }
                            type="button"
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-secondary-fixed text-secondary group-hover:bg-surface-container-lowest group-hover:text-primary flex items-center justify-center font-bold text-xs transition-colors">
                                <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                                  favorite
                                </span>
                              </span>
                              <span className="font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant group-hover:text-on-primary/80 font-medium">
                                BẤM KHI TRAO NHẪN
                              </span>
                            </div>
                            <div>
                              <p className="font-title-md text-xs sm:text-body-md font-bold text-on-surface group-hover:text-on-primary leading-tight">
                                Trao nhẫn cưới
                              </p>
                              <p className="font-body-sm text-[11px] sm:text-body-sm text-on-surface-variant group-hover:text-on-primary/80 truncate">
                                A Thousand Years Climax
                              </p>
                            </div>
                          </button>

                          {/* Khoảnh khắc 3 */}
                          <button
                            className="p-3 sm:p-3.5 rounded-xl bg-surface-container-lowest hover:bg-primary hover:text-on-primary text-left transition-all duration-200 shadow-sm group flex flex-col justify-between gap-1.5 sm:gap-2 cursor-pointer sm:col-span-2 lg:col-span-1"
                            onClick={() =>
                              handleTriggerMoment(
                                "Marry You"
                              )
                            }
                            type="button"
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-tertiary-fixed text-tertiary group-hover:bg-surface-container-lowest group-hover:text-primary flex items-center justify-center font-bold text-xs transition-colors">
                                <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                                  celebration
                                </span>
                              </span>
                              <span className="font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant group-hover:text-on-primary/80 font-medium">
                                BẤM KHI DÂNG TRÀ
                              </span>
                            </div>
                            <div>
                              <p className="font-title-md text-xs sm:text-body-md font-bold text-on-surface group-hover:text-on-primary leading-tight">
                                Nghi thức dâng trà &amp; Rót rượu
                              </p>
                              <p className="font-body-sm text-[11px] sm:text-body-sm text-on-surface-variant group-hover:text-on-primary/80 truncate">
                                Marry You Celebration
                              </p>
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* DANH SÁCH CÁC GIAI ĐOẠN LỄ THÀNH HÔN THEO TIẾN TRÌNH */}
                <div className="space-y-4 sm:space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-2">
                    <div>
                      <span className="font-label-lg text-xs sm:text-label-lg text-primary font-bold tracking-widest uppercase">
                        Danh Sách Theo Tiến Trình
                      </span>
                      <h2 className="font-headline-md text-xl sm:text-2xl lg:text-headline-md text-on-surface font-semibold">
                        3 Giai Đoạn Âm Nhạc Lễ Thành Hôn
                      </h2>
                    </div>
                    <p className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant">
                      Bấm{" "}
                      <strong className="text-on-surface">
                        &quot;Bật Giai Đoạn Này Ngay&quot;
                      </strong>{" "}
                      để tự động chuyển list nhạc tương ứng.
                    </p>
                  </div>

                  <div className="space-y-3 sm:space-y-4" id="timeline-accordion">
                    {PHASES_DATA.map((phase) => {
                      const isActive = activePhaseId === phase.id;

                      return (
                        <div
                          key={phase.id}
                          className={`phase-card bg-surface-container-lowest rounded-2xl p-4 sm:p-6 transition-all duration-200 ${
                            isActive
                              ? "shadow-md ring-2 ring-primary/40 relative overflow-hidden"
                              : "shadow-sm hover:shadow-md"
                          }`}
                          data-phase={phase.id}
                        >
                          {isActive && (
                            <div className="absolute top-0 right-0 px-3 sm:px-4 py-0.5 sm:py-1 bg-primary text-on-primary font-label-sm text-[10px] sm:text-label-sm rounded-bl-xl font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                              <span className="w-1.5 h-1.5 rounded-full bg-surface-container-lowest animate-ping"></span>
                              Giai đoạn đang kích hoạt
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                            <div className="flex items-center gap-3 sm:gap-4">
                              <span
                                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl font-headline-sm text-base sm:text-headline-sm flex items-center justify-center shrink-0 ${
                                  isActive
                                    ? "bg-primary text-on-primary shadow-md"
                                    : "bg-surface-container-high text-on-surface"
                                }`}
                              >
                                {phase.number}
                              </span>
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <h3
                                  className={`font-title-lg text-base sm:text-title-lg font-bold ${
                                    isActive ? "text-primary" : "text-on-surface"
                                  }`}
                                >
                                  {phase.title}
                                </h3>
                                <span
                                  className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] sm:text-label-sm ${
                                    isActive
                                      ? "bg-secondary-fixed text-on-secondary-container font-semibold"
                                      : "bg-surface-container-high text-on-surface-variant"
                                  }`}
                                >
                                  {phase.duration}
                                </span>
                              </div>
                              <p
                                className={`font-body-md text-xs sm:text-body-md ${
                                  isActive
                                    ? "text-on-surface font-medium"
                                    : "text-on-surface-variant"
                                }`}
                              >
                                {phase.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
                            {isActive ? (
                              <span className="w-full sm:w-auto justify-center px-4 py-2 sm:py-2.5 rounded-xl bg-primary-fixed text-on-primary-fixed-variant font-label-md text-xs sm:text-label-md font-bold flex items-center gap-2">
                                <span className="material-symbols-outlined text-[18px] sm:text-[20px]">
                                  equalizer
                                </span>
                                <span>Đang phát giai đoạn này</span>
                              </span>
                            ) : (
                              <button
                                className="btn-activate-phase w-full sm:w-auto justify-center px-4 sm:px-5 py-2 sm:py-3 rounded-xl bg-surface-container-low hover:bg-secondary-fixed text-on-surface font-label-lg text-xs sm:text-label-lg font-bold flex items-center gap-2 transition-all cursor-pointer"
                                type="button"
                                onClick={() => handleActivatePhase(phase.id)}
                              >
                                <span className="material-symbols-outlined text-[18px] sm:text-[20px]">
                                  play_arrow
                                </span>
                                <span>Bật Giai Đoạn Này Ngay</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Song list for this phase (Responsive: 1 col on mobile, 2 col on tablet, 3 col on desktop) */}
                        <div
                          className={`mt-3 sm:mt-4 pt-3 sm:pt-4 rounded-xl p-2.5 sm:p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5 ${
                            isActive
                              ? "bg-primary-fixed/20"
                              : "bg-surface-container-low/50"
                          }`}
                        >
                          {phase.songs.map((song) => {
                            const isCurrentSong = currentSong.title === song.title;

                            return (
                              <div
                                key={song.id}
                                className={`song-item flex items-center justify-between p-2.5 rounded-lg bg-surface-container-lowest transition-all cursor-pointer ${
                                  isCurrentSong
                                    ? "shadow-sm border-0 ring-1 ring-primary/30"
                                    : isActive
                                    ? "hover:bg-primary-fixed/40"
                                    : "hover:bg-secondary-fixed/30"
                                }`}
                                onClick={() => handleSelectSong(song.title, phase.id)}
                              >
                                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 pr-2">
                                  {isCurrentSong ? (
                                    <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                                      <span className="material-symbols-outlined text-[13px] sm:text-[14px]">
                                        volume_up
                                      </span>
                                    </span>
                                  ) : (
                                    <span className="material-symbols-outlined text-primary text-[18px] sm:text-[20px] shrink-0">
                                      music_note
                                    </span>
                                  )}
                                  <div className="truncate min-w-0">
                                    <p
                                      className={`font-body-md text-xs sm:text-body-md truncate ${
                                        isCurrentSong
                                          ? "font-bold text-primary"
                                          : "font-semibold text-on-surface"
                                      }`}
                                    >
                                      {song.title}
                                    </p>
                                    <p
                                      className={`font-body-sm text-[11px] sm:text-body-sm truncate ${
                                        isCurrentSong
                                          ? "text-primary/80 font-medium"
                                          : "text-on-surface-variant"
                                      }`}
                                    >
                                      {isCurrentSong
                                        ? `${song.subtitle || song.artist} • Đang phát`
                                        : song.subtitle || `${song.artist} • ${song.duration}`}
                                    </p>
                                  </div>
                                </div>

                                {isCurrentSong ? (
                                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                                    <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                                      equalizer
                                    </span>
                                  </span>
                                ) : (
                                  <button
                                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-surface-container hover:bg-primary hover:text-on-primary flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                    type="button"
                                    aria-label={`Phát bài ${song.title}`}
                                  >
                                    <span className="material-symbols-outlined text-[18px] sm:text-[20px]">
                                      play_arrow
                                    </span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* KHUNG LƯU Ý CHO ĐIỀU PHỐI VIÊN ÂM THANH */}
              <div className="rounded-2xl bg-surface-container-low p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-secondary-fixed flex items-center justify-center text-secondary shrink-0 mt-0.5 sm:mt-0">
                    <span className="material-symbols-outlined text-[20px] sm:text-[22px]">
                      tips_and_updates
                    </span>
                  </div>
                  <div>
                    <p className="font-title-md text-sm sm:text-title-md text-on-surface font-bold">
                      Mẹo vận hành âm thanh lễ thành hôn
                    </p>
                    <p className="font-body-sm text-xs sm:text-body-sm text-on-surface-variant">
                      Khi đại diện hai họ bắt đầu phát biểu và trao sính lễ,
                      hãy ấn nút{" "}
                      <strong className="text-secondary font-bold">
                        &quot;Chuyển mượt (Fade-out 3s)&quot;
                      </strong>{" "}
                      để âm lượng hạ từ từ êm dịu, không ngắt đột ngột gây gián
                      đoạn không khí trang trọng.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant font-label-md text-xs sm:text-label-md shrink-0">
                  <span className="inline-block w-2.5 h-2.5 rounded-full bg-tertiary"></span>
                  <span>Hệ Thống Trực Tuyến: Sẵn Sàng 100%</span>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* FOOTER */}
        <footer className="w-full bg-surface-container-low py-4 sm:py-space-lg mt-auto">
          <div className="w-full px-3 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-4 text-center md:text-left max-w-7xl mx-auto">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[18px]">
                volunteer_activism
              </span>
              <span className="font-headline-sm text-xs sm:text-body-md text-on-surface">
                Hà Phương &amp; Mai Phương • Lễ Thành Hôn Trọn Vẹn Yêu Thương
              </span>
            </div>
            <p className="font-body-sm text-[11px] sm:text-body-sm text-on-surface-variant italic">
              &quot;Chúc đôi uyên ương trăm năm hạnh phúc, vẹn tròn sắc son đính
              ước bên nhau.&quot;
            </p>
            <div className="flex items-center gap-2.5 sm:gap-3 font-label-sm text-[10px] sm:text-label-sm text-on-surface-variant">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-tertiary text-[14px]">
                  graphic_eq
                </span>
                <span>48kHz • Lossless Audio</span>
              </span>
              <span>•</span>
              <span>Grand Ballroom</span>
            </div>
          </div>
        </footer>
    </div>
  );
}
