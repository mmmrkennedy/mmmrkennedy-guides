const INDEX_NAV_LABELS = {
    BO7: "BO7", BO6: "BO6", VG: "Vanguard", BO_CW: "Cold War",
    BO4: "BO4", WW2: "WW2", IW: "IW", BO3: "BO3",
    AW: "AW", BO2: "BO2", BO1: "BO1", WAW: "WAW",
};

/** Prerendered: it sits above every map list, so adding it from a script would shift the page. */
function preRenderIndexNav(document) {
    const nav = document.querySelector("[data-index-nav]");
    if (!nav) return false;

    const chipsBox = nav.querySelector(".index-nav__chips");
    const container = document.querySelector(".content-container");
    if (!chipsBox || !container) return false;

    chipsBox.replaceChildren();
    for (const heading of container.querySelectorAll("h2[id]")) {
        // Must match index-filter.ts: a game is an <h2 id> with a <ul> after it.
        let list = heading.nextElementSibling;
        while (list && list.tagName !== "UL") list = list.nextElementSibling;
        if (!list) continue;

        const chip = document.createElement("a");
        chip.className = "index-nav__chip";
        chip.href = "#" + heading.id;
        chip.textContent = INDEX_NAV_LABELS[heading.id] || heading.id;
        chip.dataset.target = heading.id;
        chipsBox.appendChild(chip);
    }
    if (!chipsBox.children.length) return false;

    renderIndexProgress(document, container);
    return true;
}

/**
 * Keyed by path so a map listed under two games counts once. Runs before
 * unlinkUnwrittenGuides (links.cjs), but data-href is matched too in case that
 * order changes.
 */
function renderIndexProgress(document, container) {
    const box = document.querySelector("[data-index-progress]");
    if (!box) return;

    const maps = new Map();
    for (const a of container.querySelectorAll("a[href], a[data-href]")) {
        if (a.classList.contains("solver-link")) continue;
        const target = a.getAttribute("href") || a.getAttribute("data-href") || "";
        const mapPath = target.split(/[?#]/)[0].replace(/\/+$/, "");
        if (!mapPath.startsWith("/games/")) continue;
        const complete = !a.classList.contains("disabled");
        maps.set(mapPath, (maps.get(mapPath) ?? false) || complete);
    }

    const total = maps.size;
    if (total === 0) return;

    let done = 0;
    for (const complete of maps.values()) if (complete) done++;

    let pct = Math.round((done / total) * 100);
    if (pct === 100 && done < total) pct = 99;
    if (pct === 0 && done > 0) pct = 1;

    box.textContent = `${done} / ${total} Guides Complete · ${pct}%`;
    const left = total - done;
    box.title = left === 0 ? "Every map is covered" : `${left} still being written`;
    box.removeAttribute("hidden");
}

module.exports = { preRenderIndexNav };
