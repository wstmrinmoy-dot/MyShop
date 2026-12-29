(function () {
  // Only run inside the Android app
  if (!window.Capacitor || !window.Capacitor.isNativePlatform()) {
    return;
  }

  let startY = 0;
  let currentY = 0;
  let refreshing = false;

  const threshold = 100;

  const indicator = document.createElement("div");

  indicator.innerHTML = "↓ Pull to refresh";

  Object.assign(indicator.style, {
    position: "fixed",
    top: "-55px",
    left: "0",
    width: "100%",
    height: "50px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#131921",
    color: "#ffb900",
    fontSize: "14px",
    fontWeight: "bold",
    zIndex: "99999",
    transition: "top 0.2s ease",
  });

  document.addEventListener("DOMContentLoaded", function () {
    document.body.appendChild(indicator);
  });

  document.addEventListener(
    "touchstart",
    function (event) {
      if (refreshing) return;

      if (window.scrollY <= 0) {
        startY = event.touches[0].clientY;
      } else {
        startY = 0;
      }
    },
    { passive: true },
  );

  document.addEventListener(
    "touchmove",
    function (event) {
      if (!startY || refreshing) return;

      currentY = event.touches[0].clientY;

      const distance = currentY - startY;

      if (distance > 0 && window.scrollY <= 0) {
        indicator.style.top = Math.min(distance - 55, 0) + "px";

        if (distance >= threshold) {
          indicator.innerHTML = "↑ Release to refresh";
        } else {
          indicator.innerHTML = "↓ Pull to refresh";
        }
      }
    },
    { passive: true },
  );

  document.addEventListener(
    "touchend",
    function () {
      if (!startY || refreshing) return;

      const distance = currentY - startY;

      if (distance >= threshold && window.scrollY <= 0) {
        refreshing = true;
        indicator.innerHTML = "⟳ Refreshing...";
        indicator.style.top = "0";

        setTimeout(function () {
          window.location.reload();
        }, 300);
      } else {
        indicator.style.top = "-55px";
      }

      startY = 0;
      currentY = 0;
    },
    { passive: true },
  );
})();
