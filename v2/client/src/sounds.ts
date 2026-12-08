const sounds: Record<string, HTMLAudioElement> = {
  NEWGAME: new Audio("/assets/sounds/162464__kastenfrosch__message.mp3"),
  NEWPLAYER: new Audio("/assets/sounds/162476__kastenfrosch__gotitem.mp3"),
  LOSTPLAYER: new Audio("/assets/sounds/162465__kastenfrosch__lostitem.mp3"),
};

for (const s of Object.values(sounds)) {
  s.volume = 0.15;
}

// Browsers block audio until the user interacts with the page; prime on first click.
let primed = false;
function prime() {
  if (primed) return;
  primed = true;
  for (const s of Object.values(sounds)) {
    s.muted = true;
    s.play().catch(() => {});
    s.onended = () => {
      s.muted = false;
      s.onended = null;
    };
  }
  document.removeEventListener("click", prime);
}
document.addEventListener("click", prime);

export function playSound(sound: string) {
  const audio = sounds[sound];
  if (audio) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }
}
