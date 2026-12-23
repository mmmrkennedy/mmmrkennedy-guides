/**
 * Solver listings for each map's hub (solver-hub-list.njk), from solver page
 * front matter:
 *
 *   solverTitle   required; card name.
 *   solverHub     true on a map's hub page, which lists the map's other solvers.
 *   description   the line under the card.
 *   hubLine       optional: shorter line for the card, falls back to `description`.
 *   solverOrder   optional: quest order among the map's solvers.
 */

const clean = (url) => url.split("?")[0].replace(/\.html$/, "");

const folderOf = (url) => clean(url).split("/").slice(0, -1).join("/");

const isHub = (item) => item.data.solverHub === true;

const bySolverOrder = (a, b) =>
    (a.data.solverOrder ?? Infinity) - (b.data.solverOrder ?? Infinity) ||
    a.data.solverTitle.localeCompare(b.data.solverTitle);

function solverPages(collectionApi) {
    return collectionApi
        .getAll()
        .filter((item) => item.data.solverTitle)
        .sort(bySolverOrder);
}

function solverSpokes(pages, url) {
    const folder = folderOf(url);
    return (pages || []).filter((item) => !isHub(item) && folderOf(item.url) === folder);
}

module.exports = { solverPages, solverSpokes };
