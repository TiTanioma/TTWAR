(() => {
  const REQUEST_TYPE = "lina-farm-settings-request";
  const RESPONSE_TYPE = "lina-farm-settings-response";

  window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    if (event.data?.type !== REQUEST_TYPE || typeof event.data.requestId !== "string") return;

    try {
      const settings = await chrome.storage.local.get({
        farmListEnabled: false,
        farmListMinMin: 2,
        farmListMaxMin: 3
      });
      window.postMessage({
        type: RESPONSE_TYPE,
        requestId: event.data.requestId,
        settings
      }, location.origin);
    } catch (error) {
      console.error("[FarmListSettings] Could not read extension settings:", error);
      window.postMessage({
        type: RESPONSE_TYPE,
        requestId: event.data.requestId,
        error: error.message
      }, location.origin);
    }
  });
})();
