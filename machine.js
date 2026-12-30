(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const menu = $(".menu"),
    nav = $("#nav");
  function setMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
    if (open) nav.querySelector("a").focus({ preventScroll: true });
  }
  menu.onclick = () => setMenu(!nav.classList.contains("open"));
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("focusin", (e) => {
    if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false);
  });

  // Sound defaults on; AudioContext unlocks on the first press (autoplay policy).
  let audio,
    sound = true;
  const toggle = $(".sound");
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) toggle.hidden = true;
  function unlockAudio() {
    if (!sound || !Audio) return null;
    try {
      audio ??= new Audio();
    } catch {
      toggle.hidden = true;
      return null;
    }
    // iOS Safari: create + resume + play a silent buffer inside the gesture.
    const resumed = audio.state === "running" ? Promise.resolve() : audio.resume();
    try {
      const silent = audio.createBufferSource();
      silent.buffer = audio.createBuffer(1, 1, audio.sampleRate);
      silent.connect(audio.destination);
      silent.start(0);
    } catch {}
    return resumed.catch(() => {});
  }
  function whirr(duration) {
    const ready = unlockAudio();
    if (!ready) return;
    const play = () => {
      if (!sound || !audio || audio.state === "closed") return;
      const sample = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
      const data = sample.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const t = i / audio.sampleRate,
          noise = Math.random() * 2 - 1;
        const key = Math.exp(-t * 55) * (0.5 * noise + 0.65 * Math.sin(t * 740));
        const roll = Math.max(0, Math.sin((t - 0.09) * 99)) ** 2;
        const motor =
          t < 0.09
            ? 0
            : (0.16 * noise + 0.14 * Math.sin(t * 2690) + 0.18 * Math.sin(t * 1100) + 0.12 * Math.sin(t * 220)) *
              roll;
        data[i] = Math.max(-0.95, Math.min(0.95, (key + motor) * Math.min(1, (duration - t) * 60)));
      }
      const src = audio.createBufferSource();
      src.buffer = sample;
      const gain = audio.createGain();
      gain.gain.value = 1.6;
      const comp = audio.createDynamicsCompressor();
      src.connect(gain).connect(comp).connect(audio.destination);
      src.start(audio.currentTime + 0.01);
    };
    // Start only once running; scheduling into a suspended iOS context drops it.
    if (audio.state === "running") play();
    else ready.then(play);
  }
  // Unlock on press-down so the context is running before the click fires feed().
  document.addEventListener("pointerdown", unlockAudio, { capture: true });
  document.addEventListener("touchend", unlockAudio, { capture: true, passive: true });
  toggle.onclick = () => {
    try {
      audio ??= new Audio();
    } catch {
      toggle.hidden = true;
      return;
    }
    sound = !sound;
    toggle.setAttribute("aria-pressed", sound);
    $("span.sound-label").textContent = sound ? "Sound on" : "Sound off";
    if (sound) whirr(0.07);
    else if (audio) {
      audio.close().catch(() => {});
      audio = null;
    }
  };

  const stack = $(".stack"),
    machine = $(".machine"),
    ticket = $("#ticket");
  const dialog = $("dialog"),
    live = $("#live");
  const ideas = window.ideas,
    count = ideas.length;
  const key = "brimful-press-v1";
  const num = (id) => String(id + 1).padStart(3, "0");
  let seen = [],
    position = 0,
    busy = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (
      Array.isArray(saved) &&
      new Set(saved).size === saved.length &&
      saved.every((id) => Number.isInteger(id) && ideas[id])
    )
      seen = saved;
  } catch {}
  function updateStack() {
    stack.hidden = !seen.length;
    $(".stack span").textContent = seen.length;
  }
  updateStack();
  function render(el, id, small) {
    const [name, desc] = ideas[id];
    el.innerHTML =
      '<span class="serial"><img src="assets/wordmark.png" alt="Brimful Co."><span></span></span><strong></strong><span class="desc"></span><span class="base"><span></span><b class="barcode"></b></span>';
    el.querySelector(".serial span").textContent = "#" + num(id) + " / " + count;
    el.querySelector("strong").textContent = name;
    el.querySelector(".desc").textContent = desc;
    el.querySelector(".base span").textContent = small ? "VIEW PRINT ↗" : "BRIMFULCO.COM";
    if (small) el.setAttribute("aria-label", "Open print " + num(id) + ", " + name + ". " + desc);
  }
  const paper = $(".paper");
  async function feed() {
    if (busy) return;
    busy = true;
    const remaining = ideas.map((_, i) => i).filter((id) => !seen.includes(id));
    // After the full set, keep all prints and move each new pick to the end.
    const choices = remaining.length ? remaining : seen.slice(0, -1);
    const pick = choices[Math.floor(Math.random() * choices.length)];
    seen = seen.filter((id) => id !== pick);
    seen.push(pick);
    try {
      localStorage.setItem(key, JSON.stringify(seen));
    } catch {}
    const animate = !reduced.matches && !!paper.animate;
    try {
      whirr(animate ? 0.56 : 0.07);
      if (animate) {
        machine.classList.add("feeding");
        setTimeout(() => machine.classList.remove("feeding"), 140);
        // Tear the outgoing receipt free. The next one feeds through a fixed slot.
        const slot = $(".slot");
        slot.style.overflow = "visible";
        const old = paper.animate(
          [
            { transform: "translate(0,0) rotate(0)", opacity: 1 },
            { transform: "translate(-9%,-19%) rotate(-9deg)", opacity: 1, offset: 0.55 },
            { transform: "translate(-24%,-45%) rotate(-18deg)", opacity: 0 },
          ],
          { duration: 188, easing: "ease-in" },
        );

        machine.animate(
          [
            { translate: "0 0" },
            { translate: "0 0.55%" },
            { translate: "0 -0.2%" },
            { translate: "0 0" },
          ],
          { duration: 182 },
        );
        await old.finished;
        slot.style.overflow = "";
      }
      $(".welcome").hidden = true;
      render(ticket, pick, true);
      ticket.hidden = false;
      updateStack();
      live.textContent =
        "Idea " +
        (pick + 1) +
        ". " +
        ideas[pick].join(". ") +
        (seen.length === count ? " All 100 collected." : "");
      if (animate) {
        stack.animate(
          [
            { transform: "rotate(-3deg) scale(.94)" },
            { transform: "rotate(-6deg) scale(1.08)" },
            { transform: "rotate(-3deg)" },
          ],
          { duration: 285, delay: 350 },
        );
        $(".rays").animate(
          [
            { scale: ".45", opacity: 0 },
            { scale: "1.18", opacity: 1 },
            { scale: "1", opacity: 1 },
          ],
          { duration: 320, delay: 210 },
        );
        await paper.animate(
          [100, 72, 70, 42, 40, 17, 16, 0].map((y) => ({ transform: "translateY(" + y + "%)" })),
          { duration: 425, easing: "linear" },
        ).finished;
      }
    } finally {
      busy = false;
    }
  }
  $(".push").onclick = feed;
  $(".note").onclick = feed;
  machine.addEventListener("click", (e) => {
    if (e.target === machine || e.target.closest(".welcome")) feed();
  });
  function showAt(i) {
    position = Math.min(seen.length - 1, Math.max(i, 0));
    render($(".sheet"), seen[position], false);
    $("output").textContent = position + 1 + " of " + seen.length;
    $("#prev").disabled = position === 0;
    $("#next").disabled = position === seen.length - 1;
    dialog.scrollTop = 0;
  }
  stack.onclick = ticket.onclick = () => {
    if (!seen.length) return;
    showAt(seen.length - 1);
    dialog.showModal();
    $(".close").focus({ preventScroll: true });
  };
  $("#prev").onclick = () => showAt(position - 1);
  $("#next").onclick = () => showAt(position + 1);
  $(".close").onclick = () => dialog.close();
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") showAt(position - 1);
    if (e.key === "ArrowRight") showAt(position + 1);
  });
  dialog.addEventListener("click", (e) => {
    const rect = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom)
    )
      dialog.close();
  });
  $("#print").onclick = () => window.print();

  // Keep the print export independent of file URL image permissions.
  $("#save").onclick = () => {
    const id = seen[position],
      [title, description] = ideas[id];
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1260;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffdf36";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fffefa";
    ctx.beginPath();
    for (let i = 0; i < 30; i++) {
      ctx.lineTo(90 + i * 30, 100);
      ctx.lineTo(105 + i * 30, 85);
    }
    ctx.lineTo(990, 100);
    for (let i = 0; i < 30; i++) {
      ctx.lineTo(990 - i * 30, 1160);
      ctx.lineTo(975 - i * 30, 1175);
    }
    ctx.lineTo(90, 1160);
    ctx.fill();
    const ink = "#121214";
    ctx.fillStyle = ink;
    ctx.font = "38px Mono, monospace";
    ctx.drawImage($(".welcome img"), 145, 136, 126, 126);
    ctx.fillText("IDEA MACHINE", 299, 222);
    ctx.textAlign = "right";
    ctx.fillText("#" + num(id) + " / 100", 925, 222);
    ctx.lineWidth = 3;
    ctx.setLineDash([11, 8]);
    ctx.strokeStyle = ink;
    for (const y of [289, 944]) {
      ctx.beginPath();
      ctx.moveTo(155, y);
      ctx.lineTo(925, y);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#183bf2";
    ctx.font = "900 115px DM, sans-serif";
    ctx.fillText(title, 540, 497, 795);
    ctx.fillStyle = ink;
    ctx.font = "550 56px DM, sans-serif";
    const lines = [""];
    description.split(" ").forEach((word) => {
      const text = (lines.at(-1) + " " + word).trim();
      if (ctx.measureText(text).width > 760) lines.push(word);
      else lines[lines.length - 1] = text;
    });
    lines.forEach((line, i) => ctx.fillText(line, 540, 712 + (i - (lines.length - 1) / 2) * 69));
    ctx.font = "36px Mono, monospace";
    ctx.textAlign = "left";
    ctx.fillText("BRIMFULCO.COM", 155, 1063);
    for (let x = 610, j = 0; x < 917; j++) {
      const w = [4, 9, 7, 15, 3, 5, 11, 5, 4][(j + id) % 9];
      ctx.fillRect(x, 1015, w, 62);
      x += w + (j % 5) + 3;
    }
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "Brimful-" + num(id) + "-" + title.replaceAll(" ", "-") + ".png";
    a.click();
  };
})();
