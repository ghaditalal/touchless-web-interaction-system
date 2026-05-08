const video = document.getElementById("webcam");
const canvas = document.getElementById("canvas");
const startBtn = document.getElementById("startBtn");
const gestureText = document.getElementById("gestureText");
const actionMessage = document.getElementById("actionMessage");

const ctx = canvas.getContext("2d");

let hands;
let camera;
let previousX = null;
let currentCard = 0;
let canSwipe = true;
let controlMode = true;
let isCameraRunning = false;

const cards = document.querySelectorAll(".demo-card");

startBtn.addEventListener("click", () => {
  if (isCameraRunning) {
    stopCamera();
  } else {
    setupHands();
  }
});

function setupHands() {
  isCameraRunning = true;
  startBtn.textContent = "Stop Camera";

  hands = new Hands({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 0,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6
  });

  hands.onResults(onResults);

  camera = new Camera(video, {
    onFrame: async () => {
      if (isCameraRunning) {
        await hands.send({ image: video });
      }
    },
    width: 640,
    height: 480
  });

  camera.start();

  gestureText.textContent = "Hand Tracking Active";
  actionMessage.textContent = "Swipe your hand to navigate between cards.";
}

function stopCamera() {
  isCameraRunning = false;
  startBtn.textContent = "Start Camera";

  if (camera) {
    camera.stop();
  }

  if (video.srcObject) {
    video.srcObject.getTracks().forEach(track => track.stop());
    video.srcObject = null;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  gestureText.textContent = "Camera Stopped";
  actionMessage.textContent = "Click Start Camera to use gesture controls again.";

  previousX = null;
}

function onResults(results) {
  if (!isCameraRunning) return;

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    const landmarks = results.multiHandLandmarks[0];

    drawLandmarks(landmarks);
    detectGesture(landmarks);
  } else {
    gestureText.textContent = "No Hand Detected";
  }
}

function drawLandmarks(landmarks) {
  for (let point of landmarks) {
    ctx.beginPath();
    ctx.arc(
      point.x * canvas.width,
      point.y * canvas.height,
      6,
      0,
      2 * Math.PI
    );
    ctx.fillStyle = "#67e8f9";
    ctx.fill();
  }
}

function detectGesture(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];

  const indexFingerUp = landmarks[8].y < landmarks[6].y;
  const middleFingerUp = landmarks[12].y < landmarks[10].y;
  const ringFingerUp = landmarks[16].y < landmarks[14].y;
  const pinkyUp = landmarks[20].y < landmarks[18].y;

  const extendedFingers = [
    indexFingerUp,
    middleFingerUp,
    ringFingerUp,
    pinkyUp
  ].filter(Boolean).length;

  const distance = Math.hypot(
    thumbTip.x - indexTip.x,
    thumbTip.y - indexTip.y
  );

  const currentX = landmarks[9].x;

  if (extendedFingers === 0) {
    controlMode = false;
    gestureText.textContent = "Control Mode Paused";
    actionMessage.textContent = "Show open hand to activate control mode.";
    return;
  }

  if (extendedFingers >= 4) {
    controlMode = true;
    gestureText.textContent = "Control Mode Active";
  }

  if (!controlMode) {
    return;
  }

  if (distance < 0.05) {
    gestureText.textContent = "Pinch Detected";
    activateCurrentCard();
    return;
  }

  if (previousX !== null && canSwipe) {
    const movement = currentX - previousX;

    if (movement > 0.06) {
      nextCard();
      gestureText.textContent = "Swipe Right";
      lockSwipe();
      previousX = null;
      return;
    }

    if (movement < -0.06) {
      previousCard();
      gestureText.textContent = "Swipe Left";
      lockSwipe();
      previousX = null;
      return;
    }
  }

  previousX = currentX;
}

function lockSwipe() {
  canSwipe = false;

  setTimeout(() => {
    canSwipe = true;
  }, 900);
}

function nextCard() {
  cards[currentCard].classList.remove("active");
  currentCard = (currentCard + 1) % cards.length;
  cards[currentCard].classList.add("active");
}

function previousCard() {
  cards[currentCard].classList.remove("active");
  currentCard = (currentCard - 1 + cards.length) % cards.length;
  cards[currentCard].classList.add("active");
}

function activateCurrentCard() {
  const activeCardTitle = cards[currentCard].querySelector("h3").textContent;
  actionMessage.textContent = `Activated: ${activeCardTitle}`;
}