(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".primary-nav");
  const meter = document.querySelector(".scroll-meter span");

  root.classList.add("js-motion");
  document.body.classList.add("page-transition");

  document.querySelectorAll("[data-year]").forEach((item) => {
    item.textContent = String(new Date().getFullYear());
  });

  if (menuButton && nav) {
    const closeMenu = () => {
      menuButton.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    };
    menuButton.addEventListener("click", () => {
      const open = menuButton.getAttribute("aria-expanded") !== "true";
      menuButton.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    });
    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    document.addEventListener("click", (event) => {
      if (!nav.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });
  }

  if (!reducedMotion) {
    let pointerQueued = false;
    document.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" || pointerQueued) return;
      const pointerX = event.clientX;
      const pointerY = event.clientY;
      pointerQueued = true;
      requestAnimationFrame(() => {
        root.style.setProperty("--pointer-x", `${pointerX}px`);
        root.style.setProperty("--pointer-y", `${pointerY}px`);
        pointerQueued = false;
      });
    }, { passive: true });

    document.addEventListener("click", (event) => {
      const clickedElement = event.target instanceof Element ? event.target : null;
      const link = clickedElement && clickedElement.closest("a[href]");
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.target || link.hasAttribute("download")) return;
      const destination = new URL(link.href, window.location.href);
      const current = new URL(window.location.href);
      if (destination.origin !== current.origin || !destination.pathname.toLowerCase().endsWith(".html") || destination.pathname === current.pathname) return;
      event.preventDefault();
      document.body.classList.add("page-leaving");
      window.setTimeout(() => { window.location.href = destination.href; }, 220);
    });
  }

  window.addEventListener("pageshow", () => {
    document.body.classList.remove("page-leaving");
  });

  const reveals = [...document.querySelectorAll("[data-reveal]")];
  if (reducedMotion || !("IntersectionObserver" in window)) {
    reveals.forEach((item) => item.classList.add("is-visible"));
  } else {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -32px 0px" });
    reveals.forEach((item) => revealObserver.observe(item));
  }

  let scrollQueued = false;
  const updateScroll = () => {
    if (!meter) return;
    const available = document.documentElement.scrollHeight - window.innerHeight;
    meter.style.transform = `scaleX(${available > 0 ? window.scrollY / available : 0})`;
  };
  window.addEventListener("scroll", () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      updateScroll();
      scrollQueued = false;
    });
  }, { passive: true });
  updateScroll();

  const scenes = [...document.querySelectorAll("[data-scene]")];
  scenes.forEach((scene) => {
    const canvas = scene.querySelector(".signal-canvas");
    const context = canvas && canvas.getContext("2d");
    if (!context) return;

    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let frame = 0;
    let visible = true;
    let pointerX = 0.55;
    let pointerY = 0.45;
    const codeLines = [...scene.querySelectorAll("[data-code-line]")];
    let activeCodeLine = 2;
    let traceTimeout = 0;

    const setScenePointer = (event) => {
      const bounds = scene.getBoundingClientRect();
      pointerX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
      pointerY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
      scene.style.setProperty("--mx", `${pointerX * 100}%`);
      scene.style.setProperty("--my", `${pointerY * 100}%`);
      scene.style.setProperty("--tilt-x", event.pointerType === "mouse" ? `${(0.5 - pointerY) * 7}deg` : "0deg");
      scene.style.setProperty("--tilt-y", event.pointerType === "mouse" ? `${(pointerX - 0.5) * 9}deg` : "0deg");
    };

    const traceNextLine = () => {
      if (!codeLines.length) return;
      codeLines.forEach((line, index) => line.classList.toggle("is-current", index === activeCodeLine));
      activeCodeLine = (activeCodeLine + 1) % codeLines.length;
      scene.classList.remove("is-tracing");
      // Restart the brief pulse on repeated taps without keeping a permanent RAF loop.
      void scene.offsetWidth;
      scene.classList.add("is-tracing");
      window.clearTimeout(traceTimeout);
      traceTimeout = window.setTimeout(() => scene.classList.remove("is-tracing"), 950);
    };

    const resize = () => {
      const bounds = scene.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const drawGrid = (time) => {
      const horizon = height * 0.66;
      const shift = (time * 0.012) % 32;
      context.lineWidth = 1;
      context.strokeStyle = "rgba(120, 220, 203, 0.11)";
      for (let x = -width; x <= width * 2; x += 44) {
        context.beginPath();
        context.moveTo(width * 0.56 + (x - width * 0.56) * 0.12, horizon);
        context.lineTo(x, height);
        context.stroke();
      }
      for (let depth = 0; depth < 11; depth += 1) {
        const p = (depth / 10) * (depth / 10);
        const y = horizon + p * (height - horizon) + shift * (1 - p);
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(width, y);
        context.stroke();
      }
    };

    const drawCircuit = (time) => {
      const cx = width * (0.56 + (pointerX - 0.5) * 0.06);
      const cy = height * (0.46 + (pointerY - 0.5) * 0.06);
      const radius = Math.min(width, height) * 0.22;
      context.save();
      context.translate(cx, cy);
      context.rotate(-0.24);
      [0.72, 1, 1.32].forEach((scale, index) => {
        context.beginPath();
        context.ellipse(0, 0, radius * scale, radius * scale * 0.47, 0, 0, Math.PI * 2);
        context.strokeStyle = index === 1 ? "rgba(120,220,203,.35)" : "rgba(120,220,203,.16)";
        context.lineWidth = index === 1 ? 1.2 : 1;
        context.stroke();
      });

      const pulseAngle = time * 0.00042;
      const px = Math.cos(pulseAngle) * radius;
      const py = Math.sin(pulseAngle) * radius * 0.47;
      const gradient = context.createRadialGradient(px, py, 1, px, py, 22);
      gradient.addColorStop(0, "rgba(210,237,139,.9)");
      gradient.addColorStop(1, "rgba(210,237,139,0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(px, py, 22, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#d2ed8b";
      context.beginPath();
      context.arc(px, py, 2.4, 0, Math.PI * 2);
      context.fill();

      context.strokeStyle = "rgba(210,237,139,.3)";
      context.setLineDash([3, 8]);
      context.beginPath();
      context.moveTo(-radius * 1.38, 0);
      context.lineTo(radius * 1.38, 0);
      context.stroke();
      context.restore();
    };

    const render = (time) => {
      if (!visible) {
        frame = 0;
        return;
      }
      context.clearRect(0, 0, width, height);
      drawGrid(time);
      drawCircuit(time);
      if (!reducedMotion) frame = requestAnimationFrame(render);
    };

    const start = () => {
      if (visible && !reducedMotion && !frame) frame = requestAnimationFrame(render);
      else if (visible && reducedMotion) render(0);
    };

    resize();
    start();
    window.addEventListener("resize", () => { resize(); start(); }, { passive: true });

    if ("IntersectionObserver" in window) {
      const sceneObserver = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
      }, { threshold: 0.01 });
      sceneObserver.observe(scene);
    }

    scene.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" && event.buttons === 0) return;
      setScenePointer(event);
    }, { passive: true });
    scene.addEventListener("pointerdown", (event) => {
      setScenePointer(event);
      if (!(event.target instanceof Element) || !event.target.closest("[data-scene-trace]")) traceNextLine();
    }, { passive: true });
    scene.querySelector("[data-scene-trace]")?.addEventListener("click", traceNextLine);
    scene.addEventListener("pointerleave", () => {
      scene.style.setProperty("--mx", "50%");
      scene.style.setProperty("--my", "50%");
      scene.style.setProperty("--tilt-x", "0deg");
      scene.style.setProperty("--tilt-y", "0deg");
    });
    scene.addEventListener("pointercancel", () => {
      scene.style.setProperty("--mx", "50%");
      scene.style.setProperty("--my", "50%");
      scene.style.setProperty("--tilt-x", "0deg");
      scene.style.setProperty("--tilt-y", "0deg");
    });
  });

  const aboutExplorer = document.querySelector("[data-about-explorer]");
  if (aboutExplorer) {
    const explorerSteps = {
      electronics: { index: "01", title: "Electronics", description: "Tracing how signals, components, and systems behave gives me a practical engineering lens.", point: [125, 60] },
      computing: { index: "02", title: "Computing", description: "Programming and data structures help turn a technical problem into a sequence of clear, testable decisions.", point: [375, 60] },
      software: { index: "03", title: "Software", description: "Application and front-end work bring those decisions into interfaces people can use across devices.", point: [125, 180] },
      quality: { index: "04", title: "Quality", description: "Structured testing checks whether each part behaves as expected and holds together as a complete experience.", point: [375, 180] }
    };
    const nodes = [...aboutExplorer.querySelectorAll("[data-explorer-key]")];
    const title = aboutExplorer.querySelector("[data-explorer-title]");
    const copy = aboutExplorer.querySelector("[data-explorer-copy]");
    const count = aboutExplorer.querySelector("[data-explorer-count]");
    const dot = aboutExplorer.querySelector(".explorer-trace-dot");
    const halo = aboutExplorer.querySelector(".explorer-trace-halo");

    nodes.forEach((node) => node.addEventListener("click", () => {
      const key = node.dataset.explorerKey;
      const step = explorerSteps[key];
      if (!step) return;
      aboutExplorer.dataset.active = key;
      nodes.forEach((item) => {
        const selected = item === node;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      if (title) title.textContent = step.title;
      if (copy) copy.textContent = step.description;
      if (count) count.textContent = step.index;
      if (dot) { dot.setAttribute("cx", String(step.point[0])); dot.setAttribute("cy", String(step.point[1])); }
      if (halo) { halo.setAttribute("cx", String(step.point[0])); halo.setAttribute("cy", String(step.point[1])); }
    }));
  }

  document.querySelectorAll("[data-tilt]").forEach((card) => {
    if (reducedMotion) return;
    card.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      card.style.setProperty("--card-rx", `${-y * 6}deg`);
      card.style.setProperty("--card-ry", `${x * 7}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--card-rx", "0deg");
      card.style.setProperty("--card-ry", "0deg");
    });
  });
})();
