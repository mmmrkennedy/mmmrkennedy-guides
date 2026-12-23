import { useState } from "preact/hooks";
import type { JSX } from "preact";
import { useSolverReport } from "../solver-report";
import { findSolutionsOld } from "../totenreich-old-version";

export type CellType = "empty" | "rod";
type Phase = "setup" | "results";
type Version = "new" | "old";

const defaultMessage = "Click cells to place control rods, then click Solve to see the valid Uranium Rod placements.";

function makeGrid(): CellType[][] {
    return Array.from({ length: 4 }, () => Array(4).fill("empty") as CellType[]);
}

// Game logic from zm_sat_locust's claw machine (rod_puzzle step). Cells are r * 4 + c.

// Charge per group, by group size.
const CHARGE: Record<number, number> = { 1: 3, 2: 8, 3: 15, 4: 24, 5: 35, 6: 48, 7: 63, 8: 80, 9: 100 };
const CHARGE_MIN = 63;
const CHARGE_MAX = 72;

function neighbours(k: number): number[] {
    const r = k >> 2, c = k & 3;
    const out: number[] = [];
    if (c < 3) out.push(k + 1);
    if (c > 0) out.push(k - 1);
    if (r < 3) out.push(k + 4);
    if (r > 0) out.push(k - 4);
    return out;
}

function addUnique(arr: number[], k: number) {
    if (!arr.includes(k)) arr.push(k);
}

// A uranium's group: rods joined to it through adjacent rods. The game's fill
// stops after 6 steps, so a long chain can be cut short and two groups can overlap.
function floodGroup(id: number, isRod: (k: number) => boolean, charged: Set<number>): number[] {
    const slots = [id];
    let chargedFront: number[] = [];
    let front: number[] = [];
    const visit = (k: number) => {
        if (!isRod(k)) return;
        addUnique(slots, k);
        addUnique(charged.has(k) ? chargedFront : front, k);
    };
    neighbours(id).forEach(visit);
    for (let i = 0; i < 5; i++) {
        if (chargedFront.length > 0) {
            const prev = chargedFront;
            chargedFront = [];
            for (const k of prev) neighbours(k).forEach(visit);
        }
        if (front.length > 0) {
            const prev = front;
            front = [];
            for (const k of prev) neighbours(k).forEach(visit);
        }
    }
    return slots;
}

// Scored when the 3rd uranium goes in: the last one placed starts the first
// group, then any uranium not already in a group starts its own, in placement order.
function scoreOrder(rods: Set<number>, order: number[]): { charge: number; grouped: Set<number> } {
    const isRod = (k: number) => rods.has(k) || order.includes(k);
    const last = order[order.length - 1];
    const charged = new Set([last]);
    const groups = [floodGroup(last, isRod, charged)];
    for (const u of order) {
        if (charged.has(u)) continue;
        charged.add(u);
        if (groups.some((g) => g.includes(u))) continue;
        groups.push(floodGroup(u, isRod, charged));
    }
    return {
        charge: groups.reduce((sum, g) => sum + CHARGE[g.length], 0),
        grouped: new Set(groups.flat()),
    };
}

function permutations<T>(arr: T[]): T[][] {
    if (arr.length <= 1) return [arr];
    return arr.flatMap((x, i) => permutations([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p]));
}

function combinations<T>(arr: T[], k: number): T[][] {
    if (k === 0) return [[]];
    if (arr.length < k) return [];
    const [first, ...rest] = arr;
    return [...combinations(rest, k - 1).map((c) => [first, ...c]), ...combinations(rest, k)];
}

export type Solution = {
    placements: [number, number][];
    /** Rods to highlight, as r * 4 + c. */
    grouped: Set<number>;
    /** Shown after "Solution 1 of 5 - ". */
    label: string | JSX.Element;
};

// Only placements that work whatever order the uranium goes in.
function findSolutionsNew(grid: CellType[][]): Solution[] {
    const rods = new Set<number>();
    const emptyCells: number[] = [];
    for (let k = 0; k < 16; k++) {
        if (grid[k >> 2][k & 3] === "rod") rods.add(k);
        else emptyCells.push(k);
    }

    const results: Solution[] = [];
    for (const combo of combinations(emptyCells, 3)) {
        const scores = permutations(combo).map((order) => scoreOrder(rods, order));
        if (!scores.every((s) => s.charge >= CHARGE_MIN && s.charge <= CHARGE_MAX)) continue;
        results.push({
            placements: combo.map((k) => [k >> 2, k & 3] as [number, number]),
            grouped: scores[0].grouped,
            label: `Charge: ${scores[0].charge}`,
        });
    }
    return results;
}

// Both load with the page, so switching is instant. Each reports flags under its own name.
const VERSIONS: Record<Version, { reportName: string; findSolutions: (grid: CellType[][]) => Solution[] }> = {
    new: { reportName: "TotenreichReactorSolverV2", findSolutions: findSolutionsNew },
    old: { reportName: "TotenreichReactorSolver", findSolutions: findSolutionsOld },
};

export default function TotenreichReactorSolverV2({ title }: { title?: string }) {
    const [grid, setGrid] = useState<CellType[][]>(makeGrid);
    const [phase, setPhase] = useState<Phase>("setup");
    const [solutions, setSolutions] = useState<Solution[]>([]);
    const [solutionIndex, setSolutionIndex] = useState<number>(0);
    const [version, setVersion] = useState<Version>("new");

    // Grid only: phase, solutions and solutionIndex are derived from it.
    useSolverReport(VERSIONS[version].reportName, () => ({
        "Control rods placed": grid.flatMap((row, r) =>
            row.map((cell, c) => (cell === "rod" ? [r, c] : null)).filter(Boolean),
        ),
        "Grid (row by row, # = rod)": grid.map((row) =>
            row.map((cell) => (cell === "rod" ? "#" : ".")).join(""),
        ),
    }));

    const toggleCell = (r: number, c: number) => {
        if (phase !== "setup") return;
        setGrid((prev) => {
            if (prev[r][c] === "empty") {
                const rodCount = prev.flat().filter((c) => c === "rod").length;
                if (rodCount >= 6) return prev;
            }
            const next = prev.map((row) => [...row]) as CellType[][];
            next[r][c] = next[r][c] === "empty" ? "rod" : "empty";
            return next;
        });
    };

    const showSolutions = (v: Version) => {
        setSolutions(VERSIONS[v].findSolutions(grid));
        setSolutionIndex(0);
        setPhase("results");
    };

    // Keeps the placed rods, and re-solves them if results are showing.
    const switchVersion = () => {
        const next = version === "new" ? "old" : "new";
        setVersion(next);
        if (phase === "results") showSolutions(next);
    };

    const handleReset = () => {
        setGrid(makeGrid());
        setPhase("setup");
        setSolutions([]);
        setSolutionIndex(0);
    };

    const navigate = (dir: 1 | -1) => {
        setSolutionIndex((solutionIndex + dir + solutions.length) % solutions.length);
    };

    const current = phase === "results" ? solutions[solutionIndex] : undefined;
    let message: string | JSX.Element = defaultMessage;
    if (current) {
        message = <>Solution {solutionIndex + 1} of {solutions.length} - {current.label}</>;
    } else if (phase === "results") {
        message = "No solutions found. If the layout is correct, this configuration may be unwinnable.";
    }

    const uraniumSet = new Set((current?.placements ?? []).map(([r, c]) => r * 4 + c));
    const grouped = current?.grouped ?? new Set<number>();

    const getCellClass = (r: number, c: number): string => {
        const key = r * 4 + c;
        const base = "solver-cell reactor-cell";
        if (phase === "results") {
            if (uraniumSet.has(key)) return `${base} cell-uranium is-locked`;
            if (grid[r][c] === "rod") {
                return grouped.has(key)
                    ? `${base} cell-activated is-locked`
                    : `${base} cell-rod is-locked`;
            }
            return `${base} is-locked`;
        }
        return grid[r][c] === "rod" ? `${base} cell-rod` : base;
    };

    const renderGrid = () => {
        const cells = [];
        for (let r = 0; r < 4; r++) {
            for (let c = 0; c < 4; c++) {
                cells.push(
                    <div
                        key={`reactor-${r}-${c}`}
                        className={getCellClass(r, c)}
                        onClick={() => toggleCell(r, c)}
                    />,
                );
            }
        }
        return cells;
    };

    return (
        <div
            className="solver-container solver-container--totenreich-reactor"
            data-phase={phase}
        >
            {title && <h2 className="solver-title">{title}</h2>}
            <p className="solver-instructions">{message}</p>

            <div className="solver-grid-wrapper">
                <div className="solver-grid is-framed">{renderGrid()}</div>
            </div>

            {phase === "setup" ? (
                <div className="solver-controls">
                    <button className="btn btn--solver" onClick={() => showSolutions(version)}>Solve</button>
                    <button className="btn btn--solver" onClick={handleReset}>Reset</button>
                </div>
            ) : (
                <div className="solver-controls">
                    {solutions.length > 1 && (
                        <>
                            <button className="btn btn--solver" onClick={() => navigate(-1)}>Prev</button>
                            <button className="btn btn--solver" onClick={() => navigate(1)}>Next</button>
                        </>
                    )}
                    <button className="btn btn--solver" onClick={handleReset}>Reset</button>
                </div>
            )}

            <div className="solver-controls">
                <button className="btn" onClick={switchVersion}>
                    {version === "new"
                        ? "Something wrong? Switch to the old version"
                        : "Switch back to the new version"}
                </button>
            </div>
        </div>
    );
}
