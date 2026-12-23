// Scoring from the original Totenreich solver, worked out by testing in game. Outside
// components/ because it isn't a solver of its own: TotenreichReactorSolverV2 imports
// it for its "old version" button.
import type { CellType, Solution } from "./components/TotenreichReactorSolverV2";

type Confidence = "high" | "med" | "low";

const DIRS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function getActivated(grid: CellType[][], uraniumCells: [number, number][]): Set<string> {
    const activated = new Set<string>();
    for (const [ur, uc] of uraniumCells) {
        const queue: [number, number][] = [[ur, uc]];
        const visited = new Set<string>();
        while (queue.length > 0) {
            const [cr, cc] = queue.shift()!;
            for (const [dr, dc] of DIRS) {
                const nr = cr + dr, nc = cc + dc;
                const key = `${nr},${nc}`;
                if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4 && grid[nr][nc] === "rod" && !visited.has(key)) {
                    visited.add(key);
                    activated.add(key);
                    queue.push([nr, nc]);
                }
            }
        }
    }
    return activated;
}

type Component = { size: number; uraniumCount: number };

function poweredComponents(grid: CellType[][], uraniumCells: [number, number][]): Component[] {
    const activated = getActivated(grid, uraniumCells);
    const uraniumSet = new Set<string>(uraniumCells.map(([r, c]) => `${r},${c}`));
    const powered = new Set<string>(uraniumSet);
    for (const key of activated) powered.add(key);

    const seen = new Set<string>();
    const components: Component[] = [];
    for (const key of powered) {
        if (seen.has(key)) continue;
        const [r, c] = key.split(",").map(Number);
        const q: [number, number][] = [[r, c]];
        seen.add(key);
        let size = 0;
        let uraniumCount = 0;
        while (q.length > 0) {
            const [cr, cc] = q.shift()!;
            size++;
            if (uraniumSet.has(`${cr},${cc}`)) uraniumCount++;
            for (const [dr, dc] of DIRS) {
                const nkey = `${cr + dr},${cc + dc}`;
                if (powered.has(nkey) && !seen.has(nkey)) {
                    seen.add(nkey);
                    q.push([cr + dr, cc + dc]);
                }
            }
        }
        components.push({ size, uraniumCount });
    }
    return components;
}

function baseScore(n: number): number {
    return 6.4 * n * n + 10.6 * n;
}

function computeScore(components: Component[]): {
    net: number;
    netNoBonus: number;
    bonus: number;
} {
    let netNoBonus = 0;
    let bonus = 0;

    for (const c of components) {
        if (c.uraniumCount === 0) continue;
        netNoBonus += baseScore(c.size);
        if (c.uraniumCount === 3) {
            bonus += baseScore(c.size) / 4;
        }
    }

    return { net: netNoBonus, netNoBonus, bonus };
}

const KEEP_NET_MIN = 383;
const KEEP_NET_MAX = 503;

function isKeepableScore(net: number): boolean {
    return net >= KEEP_NET_MIN && net <= KEEP_NET_MAX;
}

function combinations<T>(arr: T[], k: number): T[][] {
    if (k === 0) return [[]];
    if (arr.length < k) return [];
    const [first, ...rest] = arr;
    return [...combinations(rest, k - 1).map((c) => [first, ...c]), ...combinations(rest, k)];
}

type ScoredPlacement = {
    placements: [number, number][];
    net: number;
    netNoBonus: number;
    confidence: Confidence;
};

const CONFIDENCE_LABEL: Record<Confidence, string> = { high: "High", med: "Med", low: "Low" };

const CONFIDENCE_COLOR: Record<Confidence, string> = {
    high: "var(--color-tip-text)",
    med: "var(--color-danger-text)",
    low: "var(--color-no-return-text)",
};

const HIGH_NET_MIN = 383;
const HIGH_NET_MAX = 435;
const MED_NET_MIN = 436;
const MED_NET_MAX = 448;

function classifyConfidence(net: number): Confidence {
    if (net >= HIGH_NET_MIN && net <= HIGH_NET_MAX) return "high";
    if (net >= MED_NET_MIN && net <= MED_NET_MAX) return "med";
    return "low";
}

export function findSolutionsOld(grid: CellType[][]): Solution[] {
    const emptyCells: [number, number][] = [];
    for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
            if (grid[r][c] === "empty") emptyCells.push([r, c]);

    const results: ScoredPlacement[] = [];
    for (const combo of combinations(emptyCells, 3)) {
        const placements = combo as [number, number][];
        const components = poweredComponents(grid, placements);
        const { net, netNoBonus } = computeScore(components);
        if (!isKeepableScore(net)) continue;
        const confidence = classifyConfidence(net);
        results.push({ placements, net, netNoBonus, confidence });
    }

    const confidenceRank: Record<Confidence, number> = { high: 0, med: 1, low: 2 };
    results.sort((a, b) => {
        const cDiff = confidenceRank[a.confidence] - confidenceRank[b.confidence];
        if (cDiff !== 0) return cDiff;
        return b.net - a.net;
    });
    return results.map(({ placements, netNoBonus, confidence }) => ({
        placements,
        grouped: new Set(
            [...getActivated(grid, placements)].map((key) => {
                const [r, c] = key.split(",").map(Number);
                return r * 4 + c;
            }),
        ),
        label: (
            <>
                Confidence:{" "}
                <span style={{ color: CONFIDENCE_COLOR[confidence], fontWeight: "bold" }}>
                    {CONFIDENCE_LABEL[confidence]}
                </span>
                {" "}- Score: {Math.round(netNoBonus)}
            </>
        ),
    }));
}
