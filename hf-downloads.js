(() => {
  "use strict";

  const repositories = {
    vifailback: [
      "models/sii-rhos-ai/ViFailback-8B",
      "datasets/sii-rhos-ai/ViFailback-Dataset",
      "datasets/sii-rhos-ai/vifailback-dataset-lerobot"
    ],
    gm100: [
      "datasets/rhos-ai/gm100-cobotmagic-lerobot",
      "datasets/rhos-ai/gm100-xtrainer"
    ]
  };
  const refreshInterval = 60_000;
  const maxCacheAge = 7 * 24 * 60 * 60 * 1000;
  const validCount = value => Number.isSafeInteger(value) && value >= 0;

  async function getCount(repo, signal) {
    const url = `https://huggingface.co/api/${repo}?expand%5B%5D=downloadsAllTime`;
    const response = await fetch(url, { signal, credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error("Download statistics unavailable");
    const { id, downloadsAllTime } = await response.json();
    if (id !== repo.slice(repo.indexOf("/") + 1) || !validCount(downloadsAllTime)) {
      throw new Error("Invalid repository statistics");
    }
    return downloadsAllTime;
  }

  function createCounter(element) {
    const repos = repositories[element.dataset.hfDownloads];
    const key = "hf:downloadsAllTime:" + repos.join(",");
    let snapshot;
    let loading = false;
    try { snapshot = JSON.parse(localStorage.getItem(key)); } catch {}

    function display(cached) {
      const age = Number.isFinite(snapshot?.time) ? Date.now() - snapshot.time : Infinity;
      if (!validCount(snapshot?.total) || age < 0 || age >= maxCacheAge) {
        element.textContent = "Hugging Face downloads unavailable";
        element.removeAttribute("title");
        return;
      }
      const number = snapshot.total.toLocaleString("en-US");
      const label = " downloads on Hugging Face" + (cached ? " (cached)" : "");
      // Avoid announcing an unchanged number on every refresh.
      if (element.textContent !== number + label) {
        const strong = document.createElement("strong");
        strong.textContent = number;
        element.replaceChildren(strong, label);
      }
      element.title = "All-time downloads across " + repos.length + " repositories. Last checked " +
        new Date(snapshot.time).toLocaleString() + ".";
    }

    if (snapshot) display(true);
    else element.textContent = "Loading Hugging Face downloads…";
    element.hidden = false;

    return async function update() {
      if (loading) return;
      loading = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        // A partial sum would understate the paper's actual download count.
        const counts = await Promise.all(repos.map(repo => getCount(repo, controller.signal)));
        const total = counts.reduce((sum, count) => sum + count, 0);
        if (!validCount(total)) throw new Error("Invalid download total");
        snapshot = { total, time: Date.now() };
        display(false);
        try { localStorage.setItem(key, JSON.stringify(snapshot)); } catch {}
      } catch {
        display(true);
      } finally {
        clearTimeout(timeout);
        controller.abort();
        loading = false;
      }
    };
  }

  const updates = Array.from(document.querySelectorAll("[data-hf-downloads]"), createCounter);
  let timer;
  let nextCheck = 0;

  function schedule() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    if (now >= nextCheck || nextCheck - now > refreshInterval) {
      nextCheck = now + refreshInterval;
      updates.forEach(update => update());
    }
    timer = setTimeout(schedule, nextCheck - now);
  }

  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("pageshow", schedule);
  window.addEventListener("online", () => {
    nextCheck = 0;
    schedule();
  });
  schedule();
})();
