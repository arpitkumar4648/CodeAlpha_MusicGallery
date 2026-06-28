/* =========================================================
   Spindle — Music Player
   Vanilla JS audio controller: play/pause, next/prev, seek,
   volume, mute, shuffle, repeat, playlist, autoplay.
   ========================================================= */

// ---------- 1. Playlist data ----------
// Swap these "src" values for your own local files (e.g. "audio/track1.mp3")
// or any direct link to an audio file. Everything else keeps working as-is.
const playlist = [
  {
    title: "Daybreak Drive",
    artist: "Lo-Fi Collective",
    src: "https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3",
    cover: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=300&q=60"
  },
  {
    title: "Late Night Coding",
    artist: "Ambient Sessions",
    src: "https://cdn.pixabay.com/download/audio/2022/03/15/audio_c8e70c3534.mp3",
    cover: "https://images.unsplash.com/photo-1487058792275-0ad4aaf24ca7?w=300&q=60"
  },
  {
    title: "Golden Hour",
    artist: "Soft Static",
    src: "https://cdn.pixabay.com/download/audio/2021/11/25/audio_00fa5b4c23.mp3",
    cover: "https://images.unsplash.com/photo-1465101046530-73398c7f28ca?w=300&q=60"
  },
  {
    title: "Slow Tape Loop",
    artist: "Analog Hearts",
    src: "https://cdn.pixabay.com/download/audio/2021/10/25/audio_56cb83eb37.mp3",
    cover: "https://images.unsplash.com/photo-1458560871784-56d23406c091?w=300&q=60"
  },
  {
    title: "Window Seat",
    artist: "Lo-Fi Collective",
    src: "https://cdn.pixabay.com/download/audio/2022/02/22/audio_db6591e105.mp3",
    cover: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=300&q=60"
  },
  {
    title: "Static Bloom",
    artist: "Soft Static",
    src: "https://cdn.pixabay.com/download/audio/2022/08/02/audio_2dde668d05.mp3",
    cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&q=60"
  },
  {
    // Placeholder — drop your own licensed audio file path/link in "src" below
    // (e.g. "audio/yaari.mp3"). "Yaari" (2025, Kiara Records, ~2:50) is a real
    // released track, but I can't embed a link to copyrighted commercial audio —
    // add your own file here once you have the rights to it.
    title: "Yaari",
    artist: "Masoom Sharma",
    src: "",
    cover: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=300&q=60"
  }
];

// ---------- 2. State ----------
let currentIndex = 0;
let isPlaying = false;
let isShuffled = false;
let repeatMode = "off"; // "off" | "all" | "one"
let shuffleOrder = [];

// ---------- 3. Element references ----------
const audio = document.getElementById("audio");
const disc = document.getElementById("disc");
const tonearm = document.getElementById("tonearm");
const coverArt = document.getElementById("cover-art");

const trackIndexEl = document.getElementById("track-index");
const trackTitleEl = document.getElementById("track-title");
const trackArtistEl = document.getElementById("track-artist");

const progressBar = document.getElementById("progress-bar");
const timeCurrentEl = document.getElementById("time-current");
const timeDurationEl = document.getElementById("time-duration");

const btnPlay = document.getElementById("btn-play");
const iconPlay = document.getElementById("icon-play");
const iconPause = document.getElementById("icon-pause");
const btnPrev = document.getElementById("btn-prev");
const btnNext = document.getElementById("btn-next");
const btnShuffle = document.getElementById("btn-shuffle");
const btnRepeat = document.getElementById("btn-repeat");

const volumeBar = document.getElementById("volume-bar");
const btnMute = document.getElementById("btn-mute");
const iconVolOn = document.getElementById("icon-vol-on");
const iconVolOff = document.getElementById("icon-vol-off");
const autoplayCheck = document.getElementById("autoplay-check");

const playlistEl = document.getElementById("playlist");
const playlistCountEl = document.getElementById("playlist-count");

// ---------- 4. Helpers ----------

/** Format seconds as M:SS, guarding against NaN/Infinity before metadata loads. */
function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Build (or rebuild) the shuffled play order, keeping the current track first. */
function buildShuffleOrder() {
  const indices = playlist.map((_, i) => i).filter(i => i !== currentIndex);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  shuffleOrder = [currentIndex, ...indices];
}

// ---------- 5. Rendering ----------

function renderPlaylist() {
  playlistEl.innerHTML = "";
  playlist.forEach((track, i) => {
    const li = document.createElement("li");
    li.className = "playlist-item" + (i === currentIndex ? " active" : "");
    li.setAttribute("role", "button");
    li.setAttribute("tabindex", "0");
    li.setAttribute("aria-label", `Play ${track.title} by ${track.artist}`);

    li.innerHTML = `
      <span class="playlist-item-index">${String(i + 1).padStart(2, "0")}</span>
      <span class="playlist-item-eq" aria-hidden="true">
        <span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span>
      </span>
      <span class="playlist-item-meta">
        <div class="playlist-item-title">${track.title}</div>
        <div class="playlist-item-artist">${track.artist}</div>
      </span>
      <span class="playlist-item-duration" data-duration-for="${i}">--:--</span>
    `;

    li.addEventListener("click", () => loadTrack(i, true));
    li.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        loadTrack(i, true);
      }
    });

    playlistEl.appendChild(li);
  });
  playlistCountEl.textContent = `${playlist.length} tracks`;
}

function updateActivePlaylistItem() {
  document.querySelectorAll(".playlist-item").forEach((li, i) => {
    li.classList.toggle("active", i === currentIndex);
  });
  playlistEl.classList.toggle("is-paused", !isPlaying);
}

function updateRangeFill(rangeEl) {
  const pct = ((rangeEl.value - rangeEl.min) / (rangeEl.max - rangeEl.min)) * 100;
  rangeEl.style.setProperty("--fill", `${pct}%`);
}

// ---------- 6. Core track loading ----------

function loadTrack(index, autoPlay = false) {
  currentIndex = index;
  const track = playlist[index];

  audio.src = track.src;
  coverArt.src = track.cover;
  coverArt.alt = `${track.title} cover art`;

  trackTitleEl.textContent = track.title;
  trackArtistEl.textContent = track.artist;
  trackIndexEl.textContent = `TRACK ${String(index + 1).padStart(2, "0")} / ${String(playlist.length).padStart(2, "0")}`;

  progressBar.value = 0;
  updateRangeFill(progressBar);
  timeCurrentEl.textContent = "0:00";

  updateActivePlaylistItem();

  if (isShuffled) buildShuffleOrder();

  // This track has no audio file wired up yet — show it, but don't try to play it.
  if (!track.src) {
    timeDurationEl.textContent = "--:--";
    pauseTrack();
    trackArtistEl.textContent = `${track.artist} · add an audio file to play this`;
    return;
  }

  timeDurationEl.textContent = "0:00";

  if (autoPlay) {
    playTrack();
  } else if (isPlaying) {
    // already playing context (e.g. track ended -> auto-advance)
    playTrack();
  }
}

function playTrack() {
  audio.play().then(() => {
    isPlaying = true;
    setPlayUI(true);
  }).catch(() => {
    // Autoplay can be blocked by the browser until the user interacts once.
    isPlaying = false;
    setPlayUI(false);
  });
}

function pauseTrack() {
  audio.pause();
  isPlaying = false;
  setPlayUI(false);
}

function setPlayUI(playing) {
  iconPlay.hidden = playing;
  iconPause.hidden = !playing;
  btnPlay.setAttribute("aria-pressed", String(playing));
  btnPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
  disc.classList.toggle("spinning", playing);
  tonearm.classList.toggle("engaged", playing);
  updateActivePlaylistItem();
}

// ---------- 7. Navigation (next / previous / shuffle / repeat) ----------

function getNextIndex() {
  if (isShuffled) {
    const pos = shuffleOrder.indexOf(currentIndex);
    return shuffleOrder[(pos + 1) % shuffleOrder.length];
  }
  return (currentIndex + 1) % playlist.length;
}

function getPrevIndex() {
  if (isShuffled) {
    const pos = shuffleOrder.indexOf(currentIndex);
    return shuffleOrder[(pos - 1 + shuffleOrder.length) % shuffleOrder.length];
  }
  return (currentIndex - 1 + playlist.length) % playlist.length;
}

function nextTrack(autoTriggered = false) {
  // Don't wrap to the playlist start on a manual "Next" click if repeat is off
  // and we're already at the last track — that's a UX nicety, not required,
  // but auto-advance (autoTriggered) always honors repeat / loop logic below.
  const next = getNextIndex();
  loadTrack(next, isPlaying || autoTriggered);
}

function prevTrack() {
  loadTrack(getPrevIndex(), isPlaying);
}

function toggleShuffle() {
  isShuffled = !isShuffled;
  btnShuffle.setAttribute("aria-pressed", String(isShuffled));
  if (isShuffled) buildShuffleOrder();
}

function cycleRepeat() {
  // off -> all -> one -> off
  repeatMode = repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off";
  btnRepeat.setAttribute("aria-pressed", String(repeatMode !== "off"));
  btnRepeat.title = repeatMode === "one" ? "Repeat one" : repeatMode === "all" ? "Repeat all" : "Repeat";
  btnRepeat.style.color = repeatMode === "one" ? "var(--sage)" : "";
}

// ---------- 8. Progress + volume ----------

function onLoadedMetadata() {
  timeDurationEl.textContent = formatTime(audio.duration);
  progressBar.max = Math.floor(audio.duration) || 100;

  // Fill in duration in the playlist row too, the first time we know it.
  const row = document.querySelector(`[data-duration-for="${currentIndex}"]`);
  if (row) row.textContent = formatTime(audio.duration);
}

function onTimeUpdate() {
  if (!isFinite(audio.duration)) return;
  progressBar.value = audio.currentTime;
  updateRangeFill(progressBar);
  timeCurrentEl.textContent = formatTime(audio.currentTime);
}

function onSeek() {
  audio.currentTime = Number(progressBar.value);
  updateRangeFill(progressBar);
}

function onTrackEnd() {
  if (repeatMode === "one") {
    audio.currentTime = 0;
    playTrack();
    return;
  }

  const atLastTrack = !isShuffled && currentIndex === playlist.length - 1;

  if (atLastTrack && repeatMode === "off" && !autoplayCheck.checked) {
    // Stop cleanly at the end of the playlist.
    pauseTrack();
    audio.currentTime = 0;
    progressBar.value = 0;
    updateRangeFill(progressBar);
    return;
  }

  // Autoplay (bonus feature): automatically continue to the next track.
  nextTrack(true);
}

function setVolume(value) {
  audio.volume = value / 100;
  audio.muted = value === 0;
  updateRangeFill(volumeBar);
  iconVolOn.hidden = audio.muted;
  iconVolOff.hidden = !audio.muted;
}

function toggleMute() {
  audio.muted = !audio.muted;
  iconVolOn.hidden = audio.muted;
  iconVolOff.hidden = !audio.muted;
  if (!audio.muted && audio.volume === 0) {
    audio.volume = 0.5;
    volumeBar.value = 50;
    updateRangeFill(volumeBar);
  }
}

// ---------- 9. Event wiring ----------

btnPlay.addEventListener("click", () => (isPlaying ? pauseTrack() : playTrack()));
btnNext.addEventListener("click", () => nextTrack(false));
btnPrev.addEventListener("click", prevTrack);
btnShuffle.addEventListener("click", toggleShuffle);
btnRepeat.addEventListener("click", cycleRepeat);
btnMute.addEventListener("click", toggleMute);

progressBar.addEventListener("input", () => updateRangeFill(progressBar));
progressBar.addEventListener("change", onSeek);

volumeBar.addEventListener("input", e => setVolume(Number(e.target.value)));

audio.addEventListener("loadedmetadata", onLoadedMetadata);
audio.addEventListener("timeupdate", onTimeUpdate);
audio.addEventListener("ended", onTrackEnd);

// Keyboard shortcuts: space to play/pause, arrows to seek/skip.
document.addEventListener("keydown", e => {
  if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;

  if (e.code === "Space") {
    e.preventDefault();
    isPlaying ? pauseTrack() : playTrack();
  } else if (e.code === "ArrowRight") {
    nextTrack(false);
  } else if (e.code === "ArrowLeft") {
    prevTrack();
  }
});

// ---------- 10. Init ----------

function init() {
  renderPlaylist();
  loadTrack(0, false);
  setVolume(Number(volumeBar.value));
  updateRangeFill(progressBar);
}

init();