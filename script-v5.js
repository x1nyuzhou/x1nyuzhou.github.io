(() => {
  "use strict";

  const root = document.documentElement;
  const navLinks = [...document.querySelectorAll(".site-nav a")];
  const sections = navLinks.map(link => document.querySelector(link.hash));
  let currentLink;

  function updateNavigation() {
    // Web fonts can move a heading slightly after a direct fragment jump.
    const edge = parseFloat(getComputedStyle(root).scrollPaddingTop);
    let next = navLinks[0];
    for (const [i, section] of sections.entries()) {
      if (section.getBoundingClientRect().top <= edge + 8) next = navLinks[i];
    }
    // On tall screens, several destinations may share the last scroll position.
    if (scrollY + innerHeight >= root.scrollHeight - 1) {
      const target = navLinks.findIndex(link => link.hash === location.hash);
      if (target !== -1 && sections[target].getBoundingClientRect().top >= edge - 8) {
        next = navLinks[target];
      } else if (scrollY > 0) {
        next = navLinks[navLinks.length - 1];
      }
    }
    if (next === currentLink) return;
    currentLink?.removeAttribute("aria-current");
    next.setAttribute("aria-current", "location");
    currentLink = next;
  }

  updateNavigation();
  window.addEventListener("scroll", updateNavigation, { passive: true });
  window.addEventListener("resize", updateNavigation);
  window.addEventListener("hashchange", updateNavigation);
  if ("ResizeObserver" in window) new ResizeObserver(updateNavigation).observe(document.body);

  const themeButton = document.querySelector("[data-theme-toggle]");
  const systemDark = matchMedia("(prefers-color-scheme: dark)");

  function usingDarkTheme() {
    return root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches;
  }

  function updateThemeButton() {
    themeButton.textContent = usingDarkTheme() ? "Light mode" : "Dark mode";
  }

  themeButton.hidden = false;
  updateThemeButton();
  themeButton.addEventListener("click", () => {
    root.dataset.theme = usingDarkTheme() ? "light" : "dark";
    updateThemeButton();
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  });
  systemDark.addEventListener("change", updateThemeButton);
  window.addEventListener("storage", ({ key, newValue }) => {
    if (key !== "theme" && key !== null) return;
    if (newValue === "light" || newValue === "dark") root.dataset.theme = newValue;
    else delete root.dataset.theme;
    updateThemeButton();
  });

  async function copyText(text, button) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Legacy clipboard access also works in some local file previews.
      const field = document.createElement("textarea");
      field.value = text;
      field.readOnly = true;
      field.className = "sr-only";
      (button.closest("dialog") || document.body).append(field);
      try {
        field.select();
        return document.execCommand("copy");
      } catch {
        return false;
      } finally {
        field.remove();
        button.focus({ preventScroll: true });
      }
    }
  }

  const emailButton = document.querySelector("[data-copy-email]");
  const emailStatus = document.querySelector("[data-email-status]");
  let clearStatus;
  emailButton.hidden = false;
  emailButton.addEventListener("click", async () => {
    const email = document.querySelector("[data-email]").textContent.trim();
    const copied = await copyText(email, emailButton);
    emailStatus.textContent = copied ? "Email copied." : "Select the address to copy it.";
    clearTimeout(clearStatus);
    clearStatus = setTimeout(() => { emailStatus.textContent = ""; }, 2400);
  });

  // Normal links still open the original figure or .bib without dialog support.
  const reader = document.querySelector("#reader");
  if (typeof reader.showModal !== "function") return;
  const title = reader.querySelector("h2");
  const figure = reader.querySelector("figure");
  const image = figure.querySelector("img");
  const citationPanel = reader.querySelector("[data-citation]");
  const citation = reader.querySelector("pre");
  const save = reader.querySelector("[data-save-cite]");
  const copy = reader.querySelector("[data-copy-cite]");
  const status = reader.querySelector("[data-reader-status]");
  let opener;

  document.querySelector("main").addEventListener("click", (event) => {
    const link = event.target.closest("a[data-enlarge], a[data-cite]");
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;

    const article = link.closest("article");
    const isFigure = link.hasAttribute("data-enlarge");
    const content = article.querySelector(isFigure ? ".paper-summary, .media-summary" : ".bibtex");
    if (!content) return;
    const text = (content.content ?? content).textContent.trim();

    event.preventDefault();
    opener = link;
    figure.hidden = !isFigure;
    citationPanel.hidden = isFigure;
    title.textContent = isFigure ? article.querySelector("h3").textContent : "BibTeX";
    status.textContent = "";
    if (isFigure) {
      image.alt = link.querySelector("img").alt;
      image.src = link.href;
      figure.querySelector("figcaption").textContent = text;
    } else {
      citation.textContent = text;
      save.href = "data:application/x-bibtex;charset=utf-8," + encodeURIComponent(text + "\n");
      save.download = link.getAttribute("href").split("/").pop();
    }
    reader.showModal();
  });

  copy.addEventListener("click", async () => {
    const source = opener;
    const copied = await copyText(citation.textContent, copy);
    if (reader.open && source === opener) {
      status.textContent = copied ? "Citation copied." : "Select the citation to copy it.";
    }
  });
  reader.querySelector("[data-close-reader]").addEventListener("click", () => reader.close());
  reader.addEventListener("click", (event) => {
    if (event.target !== reader) return;
    const box = reader.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) reader.close();
  });
  reader.addEventListener("close", () => {
    opener?.focus({ preventScroll: true });
    opener = null;
  });
})();
