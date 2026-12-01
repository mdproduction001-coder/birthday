const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const stage = $('#cake-stage');
const cake = $('.cake-wrap');
const celebration = $('#celebration');
const instruction = $('#instruction');
const instructionIcon = $('#instruction-icon');
const birthdayCard = $('#birthday-card');
const photosRing = $('#photos-ring');
const carouselViewport = $('#carousel-viewport');
const MASTER_PHOTO_SRC = 'assets/images/WhatsApp Image 2026-12-01 at 4.16.45 PM.jpeg';
const CAROUSEL_PHOTO_SRCS = [
  'assets/images/WhatsApp Image 2026-12-01 at 4.16.45 PM (1).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 4.16.45 PM (2).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 4.16.45 PM (3).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.23 PM.jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.23 PM (1).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.23 PM (2).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.23 PM (3).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.24 PM.jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.24 PM (1).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.24 PM (2).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.25 PM.jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.26 PM.jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.26 PM (1).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.26 PM (2).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.27 PM.jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.27 PM (1).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.27 PM (2).jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.28 PM.jpeg',
  'assets/images/WhatsApp Image 2026-12-01 at 5.54.28 PM (1).jpeg'
];
const AUDIO_FILE_URL = 'assets/audio/happy-birthday-trimmed.mp3';

let attempt = 0;
let blown = false;
let audioContext;
let musicBus;
let musicTimer;
let musicFadeTimer;
let musicStep = 0;
let musicOn = false;
let usingAudioFile = false;
let analyserFrame;
let stream;
let micSource;
let analyser;
let listenTimeout;
let revealTimer;
let carouselFrameId = 0;
let lastCarouselFrame = 0;
let dragging = false;
let dragLastX = 0;
let marqueeOffset = 0;
let marqueeWidth = 0;

function setInstruction(message, icon = '✧') {
  instruction.textContent = message;
  instructionIcon.textContent = icon;
}

function primeAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioContext ||= new AudioContextClass();
  if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
}

function blowOut() {
  if (blown) return;
  blown = true;
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  window.clearTimeout(listenTimeout);
  cancelAnimationFrame(analyserFrame);
  micSource?.disconnect();
  analyser?.disconnect();
  stage.classList.remove('is-listening');
  cake.classList.add('blown');
  celebration.classList.add('candles-out');
  setInstruction('Your wish is on its way.', '♡');
  $('#main-title').textContent = 'Wish made';
  $('#lead').textContent = 'Now let the celebrating begin.';
  revealTimer = window.setTimeout(() => {
    birthdayCard.hidden = false;
    $('#back-button').hidden = false;
    document.body.classList.add('birthday-reveal');
    birthdayCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    launchConfetti();
    startCarousel();
    startMusic();
  }, 1400);
}

function askAgain() {
  if (blown) return;
  attempt += 1;
  setInstruction('I didn’t hear a blow. Take another deep breath and try once more.', '♡');
  stage.classList.remove('shake');
  void stage.offsetWidth;
  stage.classList.add('shake');
  $('#mic-button').innerHTML = '<span aria-hidden="true">✧</span> Blow out the candles';
}

async function startListening() {
  if (blown || stream) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    attempt = 1;
    setInstruction('Microphone unavailable? Tap “Open Your Wish” to continue.', '♡');
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    attempt = 1;
    setInstruction('Microphone audio is unavailable. Tap “Open Your Wish” to continue.', '♡');
    return;
  }
  try {
    audioContext ||= new AudioContextClass();
    await audioContext.resume();
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    micSource = audioContext.createMediaStreamSource(stream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.18;
    micSource.connect(analyser);

    const wave = new Uint8Array(analyser.fftSize);
    const spectrum = new Uint8Array(analyser.frequencyBinCount);
    stage.classList.add('is-listening');
    $('#mic-button').innerHTML = '<span aria-hidden="true">◖</span> Listening… blow now';
    setInstruction('Take a deep breath and blow toward your microphone!', '◖');

    listenTimeout = window.setTimeout(() => {
      if (blown) return;
      stopMicrophone();
      if (attempt === 0) {
        askAgain();
      } else {
        setInstruction('Your wish is ready. Tap “Open Your Wish” to continue.', '♡');
      }
    }, 8000);

    let validBlowFrames = 0;
    const listen = () => {
      if (blown || !analyser) return;
      analyser.getByteTimeDomainData(wave);
      analyser.getByteFrequencyData(spectrum);

      let energy = 0;
      let crossings = 0;
      for (let i = 1; i < wave.length; i += 1) {
        const centered = (wave[i] - 128) / 128;
        energy += centered * centered;
        if ((wave[i - 1] < 128 && wave[i] >= 128) || (wave[i - 1] >= 128 && wave[i] < 128)) crossings += 1;
      }
      const rms = Math.sqrt(energy / wave.length);
      const nyquistBin = spectrum.length;
      const highBinStart = Math.floor(nyquistBin * 700 / (audioContext.sampleRate / 2));
      const highBinEnd = Math.floor(nyquistBin * 7000 / (audioContext.sampleRate / 2));
      let totalSpectrum = 0;
      let highSpectrum = 0;
      for (let i = 1; i < spectrum.length; i += 1) {
        totalSpectrum += spectrum[i];
        if (i >= highBinStart && i <= highBinEnd) highSpectrum += spectrum[i];
      }
      const highFrequencyRatio = totalSpectrum ? highSpectrum / totalSpectrum : 0;
      const zeroCrossingRate = crossings / wave.length;
      const soundsLikeBlow = rms > 0.075 && highFrequencyRatio > 0.34 && zeroCrossingRate > 0.055;
      validBlowFrames = soundsLikeBlow ? validBlowFrames + 1 : Math.max(0, validBlowFrames - 1);

      if (validBlowFrames >= 5) {
        window.clearTimeout(listenTimeout);
        blowOut();
        return;
      }
      analyserFrame = requestAnimationFrame(listen);
    };
    listen();
  } catch {
    stopMicrophone();
    attempt = 1;
    setInstruction('Microphone permission unavailable? Tap “Open Your Wish” to continue.', '♡');
  }
}

function stopMicrophone() {
  window.clearTimeout(listenTimeout);
  cancelAnimationFrame(analyserFrame);
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  micSource?.disconnect();
  analyser?.disconnect();
  micSource = null;
  analyser = null;
  stage.classList.remove('is-listening');
}

$('#mic-button').addEventListener('click', () => {
  primeAudio();
  startListening();
});
$('#try-button').addEventListener('click', () => {
  primeAudio();
  if (blown) return;
  if (attempt >= 1) blowOut();
  else askAgain();
});

$('#back-button').addEventListener('click', () => {
  stopMicrophone();
  window.clearTimeout(revealTimer);
  stopCarousel();
  stopMusic();
  blown = false;
  attempt = 0;
  cake.classList.remove('blown');
  celebration.classList.remove('candles-out');
  birthdayCard.hidden = true;
  $('#back-button').hidden = true;
  $('#main-title').textContent = 'Happy Birthday';
  $('#lead').textContent = 'Make a wish and blow out the candles.';
  $('#mic-button').innerHTML = '<span aria-hidden="true">✧</span> Blow out the candles';
  setInstruction('Take a deep breath and blow!');
  document.body.classList.remove('birthday-reveal');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

function launchConfetti() {
  const layer = $('#confetti-layer');
  const colors = ['#e9a7a0', '#e7bc75', '#d6a7b9', '#f0d6a6', '#c9a69b', '#ffe3a2'];
  for (let i = 0; i < 64; i += 1) {
    const piece = document.createElement('span');
    piece.className = i % 3 === 0 ? 'confetti golden-particle' : 'confetti';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 1.2}s`;
    piece.style.animationDuration = `${2.3 + Math.random() * 1.8}s`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    layer.append(piece);
  }
  window.setTimeout(() => layer.replaceChildren(), 5200);
}

function buildCarousel() {
  const masterImage = $('#master-image');
  const masterPlaceholder = $('#master-placeholder');
  if (MASTER_PHOTO_SRC) {
    masterImage.src = MASTER_PHOTO_SRC;
    masterImage.alt = 'Main birthday portrait';
    masterImage.hidden = false;
    masterPlaceholder.hidden = true;
  } else {
    masterImage.removeAttribute('src');
    masterImage.hidden = true;
    masterPlaceholder.hidden = false;
  }

  const sources = CAROUSEL_PHOTO_SRCS.filter(Boolean);
  const itemCount = Math.max(9, sources.length);
  photosRing.replaceChildren();

  // Two identical sets make the flat photo stream loop without a visible seam.
  for (let copy = 0; copy < 2; copy += 1) {
    for (let i = 0; i < itemCount; i += 1) {
      const card = document.createElement('article');
      card.className = 'flow-photo';
      if (copy === 1) card.setAttribute('aria-hidden', 'true');

      if (sources[i]) {
        const image = document.createElement('img');
        image.src = sources[i];
        image.alt = copy === 0 ? `Birthday memory ${i + 1}` : '';
        image.draggable = false;
        image.loading = 'eager';
        card.append(image);
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'flow-photo-placeholder';
        placeholder.innerHTML = `<span>${i % 2 ? '&#10022;' : '&#9825;'}</span><strong>Memory ${i + 1}</strong>`;
        card.append(placeholder);
      }
      photosRing.append(card);
    }
  }
  marqueeWidth = photosRing.scrollWidth / 2;
  renderMarquee();
}

function renderMarquee() {
  if (!marqueeWidth) marqueeWidth = photosRing.scrollWidth / 2;
  if (!marqueeWidth) return;
  marqueeOffset = ((marqueeOffset % marqueeWidth) + marqueeWidth) % marqueeWidth;
  photosRing.style.transform = `translate3d(${-marqueeOffset}px, -50%, 0)`;
}

function startCarousel() {
  cancelAnimationFrame(carouselFrameId);
  marqueeWidth = photosRing.scrollWidth / 2;
  lastCarouselFrame = 0;
  renderMarquee();
  const flow = (time) => {
    if (!lastCarouselFrame) lastCarouselFrame = time;
    const delta = time - lastCarouselFrame;
    lastCarouselFrame = time;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !dragging) {
      marqueeOffset += delta * 0.055;
      renderMarquee();
    }
    carouselFrameId = requestAnimationFrame(flow);
  };
  carouselFrameId = requestAnimationFrame(flow);
}

function stopCarousel() {
  cancelAnimationFrame(carouselFrameId);
  carouselFrameId = 0;
  dragging = false;
}

carouselViewport.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') marqueeOffset = Math.max(0, marqueeOffset - 120);
  if (event.key === 'ArrowRight') marqueeOffset += 120;
  renderMarquee();
});
carouselViewport.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  dragging = true;
  dragLastX = event.clientX;
  carouselViewport.setPointerCapture(event.pointerId);
});
carouselViewport.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  marqueeOffset -= event.clientX - dragLastX;
  dragLastX = event.clientX;
  renderMarquee();
});
function finishCarouselDrag() {
  dragging = false;
}
carouselViewport.addEventListener('pointerup', finishCarouselDrag);
carouselViewport.addEventListener('pointercancel', finishCarouselDrag);
window.addEventListener('resize', () => {
  marqueeWidth = photosRing.scrollWidth / 2;
  renderMarquee();
});
function playNote(frequency, duration = 0.46) {
  if (!frequency || !audioContext || !musicBus) return;
  const oscillator = audioContext.createOscillator();
  const voice = audioContext.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  voice.gain.setValueAtTime(0.0001, audioContext.currentTime);
  voice.gain.exponentialRampToValueAtTime(0.7, audioContext.currentTime + 0.025);
  voice.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration);
  oscillator.connect(voice).connect(musicBus);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration + 0.04);
}
const birthdayMelody = [
  [261.63,.42],[261.63,.24],[293.66,.68],[261.63,.68],[349.23,.68],[329.63,.9],[0,.18],
  [261.63,.42],[261.63,.24],[293.66,.68],[261.63,.68],[392,.68],[349.23,.9],[0,.18],
  [261.63,.42],[261.63,.24],[523.25,.68],[440,.68],[349.23,.68],[329.63,.68],[293.66,.9],[0,.18],
  [466.16,.42],[466.16,.24],[440,.68],[349.23,.68],[392,.68],[349.23,1.1],[0,.45]
];

async function startMusic() {
  if (musicOn) return;
  if (AUDIO_FILE_URL) {
    const audio = $('#birthday-audio');
    audio.src = AUDIO_FILE_URL;
    audio.volume = 0;
    try {
      await audio.play();
      usingAudioFile = true;
      musicOn = true;
      musicFadeTimer = window.setInterval(() => {
        audio.volume = Math.min(0.34, audio.volume + 0.018);
        if (audio.volume >= 0.34) {
          window.clearInterval(musicFadeTimer);
          musicFadeTimer = null;
        }
      }, 120);
      setMusicState(true, 'Pause birthday music');
      return;
    } catch {
      usingAudioFile = false;
    }
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    setMusicState(false, 'Music unavailable');
    return;
  }
  audioContext ||= new AudioContextClass();
  try {
    await audioContext.resume();
  } catch {
    setMusicState(false, 'Tap to play birthday music');
    return;
  }
  musicBus ||= audioContext.createGain();
  musicBus.connect(audioContext.destination);
  musicBus.gain.cancelScheduledValues(audioContext.currentTime);
  musicBus.gain.setValueAtTime(0.0001, audioContext.currentTime);
  musicBus.gain.exponentialRampToValueAtTime(0.11, audioContext.currentTime + 2.8);
  musicStep = 0;
  musicOn = true;
  playMelodyStep();
  musicTimer = window.setTimeout(playMelodyStep, 470);
  setMusicState(true, 'Pause birthday music');
}

function playMelodyStep() {
  if (!musicOn || usingAudioFile) return;
  const [frequency, duration] = birthdayMelody[musicStep % birthdayMelody.length];
  playNote(frequency, duration);
  musicStep += 1;
  musicTimer = window.setTimeout(playMelodyStep, Math.max(270, duration * 790));
}

function stopMusic() {
  if (musicTimer) window.clearTimeout(musicTimer);
  if (musicFadeTimer) window.clearInterval(musicFadeTimer);
  musicTimer = null;
  musicFadeTimer = null;
  musicOn = false;
  if (usingAudioFile) {
    const audio = $('#birthday-audio');
    audio.pause();
    usingAudioFile = false;
  }
  if (musicBus && audioContext) {
    musicBus.gain.cancelScheduledValues(audioContext.currentTime);
    musicBus.gain.setTargetAtTime(0.0001, audioContext.currentTime, 0.18);
  }
  setMusicState(false, 'Play birthday music');
}

function setMusicState(isPlaying, label) {
  const button = $('#music-button');
  button.setAttribute('aria-pressed', String(isPlaying));
  $('#music-label').textContent = label;
}

$('#music-button').addEventListener('click', () => {
  primeAudio();
  if (musicOn) stopMusic();
  else startMusic();
});

const birthdayLayout = $('.celebration-layout');
const character = $('.birthday-character img');
birthdayLayout.addEventListener('pointermove', (event) => {
  const bounds = birthdayLayout.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  character.style.setProperty('--parallax-x', `${x * 8}px`);
  character.style.setProperty('--parallax-y', `${y * 6}px`);
});
birthdayLayout.addEventListener('pointerleave', () => {
  character.style.setProperty('--parallax-x', '0px');
  character.style.setProperty('--parallax-y', '0px');
});

buildCarousel();


