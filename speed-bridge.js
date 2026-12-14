(() => {
  let speed = 7;

  function applySpeed() {
    window.postMessage({ type: "lina-speed", speed }, location.origin);
  }

  document.addEventListener("lina-speed-request", applySpeed);

  chrome.storage.local.get({ botSpeed: 7 }).then((settings) => {
    const savedSpeed = Number(settings.botSpeed);
    if (Number.isInteger(savedSpeed) && savedSpeed >= 1 && savedSpeed <= 15) {
      speed = savedSpeed;
    }
    applySpeed();
  }).catch((error) => {
    console.error("[LinaSpeed] Could not load saved speed:", error);
    applySpeed();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    const newSpeed = Number(changes.botSpeed?.newValue);
    if (areaName !== "local" || !Number.isInteger(newSpeed) || newSpeed < 1 || newSpeed > 15) return;
    speed = newSpeed;
    applySpeed();
  });
})();
