"use strict";

// Animation never owns navigation state. Interruption, Android Back and reduced
// motion all leave the underlying controls in their new, usable state.
const motion = (() => {
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const running = new Map();
  const ease = "cubic-bezier(.2,.76,.22,1)";
  const settle = "cubic-bezier(.23,.88,.28,1.14)";
  const enabled = () => !!Element.prototype.animate && !root.classList.contains("reduce-motion");

  function stop(el) {
    const finish = running.get(el);
    if (finish) finish();
  }
  function play(el, frames, duration, easing = ease, cleanup, delay = 0) {
    stop(el);
    if (!enabled()) {
      if (cleanup) cleanup();
      return;
    }
    const animation = el.animate(frames, {duration, easing, delay, fill:"both"});
    function finish() {
      animation.onfinish = animation.oncancel = null;
      running.delete(el);
      animation.cancel();
      if (cleanup) cleanup();
    }
    running.set(el, finish);
    animation.onfinish = animation.oncancel = finish;
  }

  let reduced = false;
  function sync() {
    root.classList.toggle("reduce-motion", reduced || system.matches);
    if (!enabled()) running.forEach(finish => finish());
  }
  if (system.addEventListener) system.addEventListener("change", sync);
  else system.addListener(sync);

  // One travelling highlight per track. Measure the visible highlight on a
  // second tap, so it continues from mid-flight even across unequal labels.
  function glide(track, from, to, quick = false) {
    if (!enabled() || !from || from === to) return;
    const prev = track.querySelector(".glider");
    const source = from.getBoundingClientRect();
    const start = prev ? prev.getBoundingClientRect() : source;
    const color = prev && getComputedStyle(prev).backgroundColor;
    if (prev) stop(prev);
    const end = to.getBoundingClientRect();
    const rect = track.getBoundingClientRect();
    if (!end.width || !rect.width) return;
    const sx = track.offsetWidth / rect.width, sy = track.offsetHeight / rect.height;
    const dx = (start.left - end.left + (start.width - end.width)/2) * sx;
    // Use the natural size after the first frame so repeated taps cannot
    // compound the elastic stretch of an interrupted animation.
    const ratio = source.width / end.width;
    const nav = track.classList.contains("bottom-nav");
    const marker = document.createElement("i");
    marker.className = "glider";
    marker.setAttribute("aria-hidden","true");
    Object.assign(marker.style, {
      left: (end.left - rect.left)*sx + "px", top: (end.top - rect.top)*sy + "px",
      width: end.width*sx + "px", height: end.height*sy + "px"
    });
    track.appendChild(marker);
    track.classList.add("gliding");
    const frame = (offset, x, w, h, alpha) => ({
      offset, transform: `translateX(${x}px) scale(${w},${h})`,
      backgroundColor: !offset && color ? color : `rgba(${nav ? "245,246,250" : "255,223,18"},${alpha})`
    });
    play(marker, [
      frame(0, dx, start.width/end.width, start.height/end.height, 1),
      frame(.16, dx*.96, ratio*(nav ? 1.32 : 1.04), nav ? 1.21 : 1.08, nav ? .34 : .73),
      frame(.46, dx*.46, (1+ratio)/2*(nav ? 1.62 : 1.12), nav ? 1.26 : 1.06, nav ? .16 : .42),
      frame(.74, -Math.sign(dx)*2, nav ? 1.18 : 1.03, 1.1, .83),
      frame(.91, 0, .97, .97, 1),
      frame(1, 0, 1, 1, 1)
    ], quick ? 205 : nav ? 385 : 315, "linear", () => {
      marker.remove();
      track.classList.remove("gliding");
    });
  }

  function reveal(el, x = 0, y = 7, delay = 0) {
    play(el, [
      {opacity:0, transform:`translate(${x}px,${y}px) scale(.975)`},
      {opacity:1, transform:"none"}
    ], 285, ease, null, delay);
  }
  function switchPage(previous, next, direction) {
    stop(next);
    if (!enabled()) return;
    document.querySelectorAll(".screen.leaving").forEach(stop);
    const rect = previous.getBoundingClientRect();
    const opacity = getComputedStyle(previous).opacity;
    stop(previous);
    // Freeze the departing page before the incoming page restores its scroll.
    previous.style.top = rect.top + "px";
    previous.classList.add("leaving");
    previous.setAttribute("inert", "");
    previous.setAttribute("aria-hidden","true");
    play(previous, [
      {opacity, transform:"none"},
      {opacity:0, transform:`translateX(${-direction * 12}px) scale(.975)`}
    ], 130, ease, () => {
      previous.classList.remove("leaving");
      previous.style.removeProperty("top");
      previous.removeAttribute("inert");
      previous.removeAttribute("aria-hidden");
    });
    reveal(next, direction * 13, 0, 27);
  }

  function openSheet(el, body) {
    if (!enabled()) return;
    const picker = el.classList.contains("picker");
    play(el, [
      {opacity:0, transform:picker ? "scale(.52,.62)" : "translateY(34px) scale(.74,.28)"},
      {opacity:1, offset:.58},
      {opacity:1, transform:"none"}
    ], 355, settle);
    play(body, [{opacity:0}, {opacity:1}], 200, ease, null, 65);
  }
  function closeSheet(el, body) {
    const picker = el.classList.contains("picker");
    const delay = body.classList.contains("gliding") ? 155 : 0;
    const start = getComputedStyle(el).transform;
    const opacity = getComputedStyle(el).opacity;
    const bodyOpacity = getComputedStyle(body).opacity;
    stop(el);
    stop(body);
    // The dialog is closed immediately for focus, history and hit testing.
    // Its inert surface can still fold away while the new screen is usable.
    el.close();
    if (!enabled()) return;
    el.classList.add("closing");
    el.setAttribute("inert", "");
    play(body, [{opacity:bodyOpacity}, {opacity:0, offset:.58}, {opacity:0}], 195, ease, null, delay);
    play(el, [
      {opacity, transform:start},
      {opacity:0, transform:picker ? "scale(.54,.68)" : "translateY(44px) scale(.84,.54)"}
    ], 195, "cubic-bezier(.4,0,.35,1)", () => {
      stop(body);
      el.classList.remove("closing");
      el.removeAttribute("inert");
    }, delay);
  }

  return {
    glide, reveal, switchPage, openSheet, closeSheet, stop,
    reduce(value) { reduced = value; sync(); }
  };
})();
