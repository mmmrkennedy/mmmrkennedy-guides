import { useState, useRef } from "preact/hooks";
import { useSolverReport } from "../solver-report";

type Color = "red" | "green" | "blue" | "black" | "yellow" | "white";
type ButtonCount = 3 | 4 | 5 | 6;

interface ColorCounts {
    red: number;
    green: number;
    blue: number;
    black: number;
    yellow: number;
    white: number;
}

const COLORS: Color[] = ["red", "green", "blue", "black", "yellow", "white"];

// Result text: 'black' is light gray to stay readable on the dark panel.
const COLOR_HEX: Record<Color, string> = {
    red:    "#e74c3c",
    green:  "#2ecc71",
    blue:   "#5dade2",
    black:  "#aaaaaa",
    yellow: "#f1c40f",
    white:  "#ecf0f1",
};

// Swatches: 'black' isn't pure black so it stays visible against the panel when unselected.
const COLOR_SWATCH: Record<Color, string> = {
    red:    "#e74c3c",
    green:  "#2ecc71",
    blue:   "#5dade2",
    black:  "#3a3a3a",
    yellow: "#f1c40f",
    white:  "#ecf0f1",
};

// Ported from the game's validate_wire_logic(). W (current round) and S (special
// rounds cleared) are round state, not derived from the colours.

// The GSC scans the wires in reverse, so BL(r) is the bottom-most red
// button, not the first one found from the top.
function BL(arr: Color[], colour: Color): number {
    let index = 0;
    for (let i = 0; i < arr.length; i++) {
        if (arr[i] === colour) {
            index = i;
        }
    }
    return index + 1;
}

// S is level.specialwavescompleted. Every round before power runs
// update_special_round_counter(); after power only Ninja waves add 1, and
// those are rare before round 20, so S is taken from the power round alone.
function specialRoundsFromPowerRound(powerRound: number): number {
    if (powerRound > 19) return 4;
    if (powerRound > 14) return 3;
    if (powerRound > 9) return 2;
    if (powerRound > 4) return 1;
    return 0;
}

function processArr(buttonArr: Color[]): { counts: ColorCounts; X: number } {
    const counts: ColorCounts = {
        red: 0,
        green: 0,
        blue: 0,
        black: 0,
        yellow: 0,
        white: 0,
    };

    const X = buttonArr.length;

    for (let i = 0; i < X; i++) {
        const color = buttonArr[i].toLowerCase() as Color;
        counts[color]++;
    }

    return { counts, X };
}

function venomBoxCalc(buttonArr: Color[], roundNum: number, powerRound: number): string {
    const { counts, X } = processArr(buttonArr);
    const last = buttonArr[X - 1];
    const S = specialRoundsFromPowerRound(powerRound);

    if (X === 3) {
        if (counts.black === 0) return "Button #3";
        if (last === "green") return "Button #1";
        if (counts.red > 1) return `Button #${BL(buttonArr, "red")}`;
        return "Button #2";
    } else if (X === 4) {
        if (counts.yellow > 1 && S >= 2) return `Button #${BL(buttonArr, "yellow")}`;
        if (last === "white" && counts.blue === 0) return "Button #1";
        if (counts.black > 1) return `Button #${X}`;
        return "Button #3";
    } else if (X === 5) {
        if (roundNum <= 3) return "Button #1";
        if (counts.white === 1 && counts.blue > 1) return "Button #2";
        if (counts.red === 0 && roundNum % 2 === 0 && S < 4) return `Button #${X}`;
        return "Button #1";
    } else if (X === 6) {
        if (counts.yellow !== 0) return "Button #3";
        if (counts.black === 1 && counts.white > 1) return "Button #4";
        if (S >= 1 && counts.red > 1) return "Button #5";
        return `Button #${X}`;
    }

    return "";
}

export default function BeastVenomXBoxSolver({ title }: { title?: string }) {
    const [buttonCount, setButtonCount] = useState<ButtonCount>(3);
    const [selectedColors, setSelectedColors] = useState<Color[]>(["red", "red", "red"]);
    // 0 = empty. Not defaulted to 1: a plausible default would silently give wrong answers.
    const [roundNum, setRoundNum] = useState<number>(0);
    const [powerRound, setPowerRound] = useState<number>(0);
    const calcKeyRef = useRef(0);

    useSolverReport("BeastVenomXBoxSolver", () => ({
        "Number of buttons": buttonCount,
        "Button colours (top to bottom)": selectedColors,
        Round: roundNum >= 1 ? roundNum : null,
        "Power turned on round": powerRound >= 1 ? powerRound : null,
    }));

    const handleButtonCountChange = (newCount: ButtonCount) => {
        setButtonCount(newCount);
        const initialColors = Array(newCount).fill("red") as Color[];
        setSelectedColors(initialColors);
        calcKeyRef.current++;
    };

    const handleColorChange = (slotIndex: number, color: Color) => {
        const newColors = [...selectedColors];
        newColors[slotIndex] = color;
        setSelectedColors(newColors);
        calcKeyRef.current++;
    };

    const readRound = (e: Event) => {
        const raw = parseInt((e.currentTarget as HTMLInputElement).value, 10);
        calcKeyRef.current++;
        return Number.isNaN(raw) || raw < 1 ? 0 : raw;
    };

    // X=3 reads neither round and X=5 is the only box that reads the current
    // one, so each stays solvable with the fields it doesn't use left blank.
    const hasRounds =
        buttonCount === 3 || (powerRound >= 1 && (buttonCount !== 5 || roundNum >= 1));
    const result = selectedColors.length === buttonCount && hasRounds
        ? venomBoxCalc(selectedColors, roundNum, powerRound)
        : "";
    const solutionButtonIndex = result ? (parseInt(result.match(/#(\d+)/)?.[1] ?? "0") - 1) : -1;
    const resultColor = solutionButtonIndex >= 0 ? COLOR_HEX[selectedColors[solutionButtonIndex]] : undefined;

    return (
        <div className="solver-container">
            {title && <h2 className="solver-title">{title}</h2>}
            <p className="solver-instructions">
                Select the number of buttons and enter both rounds, then tap the color matching each button in-game (top to bottom).
            </p>

            <div className="solver-controls is-centered" role="group" aria-label="Number of buttons">
                {([3, 4, 5, 6] as const).map((n) => (
                    <button
                        key={n}
                        type="button"
                        className={`btn btn--solver${buttonCount === n ? " is-active" : ""}`}
                        aria-pressed={buttonCount === n}
                        onClick={() => handleButtonCountChange(n)}
                    >
                        {n} buttons
                    </button>
                ))}
            </div>

            <div className="solver-form-row">
                <label htmlFor="venom-x-box-round">Current Round:</label>
                <input
                    type="text"
                    pattern="[0-9]*"
                    inputMode="numeric"
                    id="venom-x-box-round"
                    value={roundNum || ""}
                    onInput={(e) => setRoundNum(readRound(e))}
                    placeholder="e.g. 12"
                    autocomplete="off"
                />
            </div>

            <div className="solver-form-row">
                <label htmlFor="venom-x-box-power">Round Power Was Turned On:</label>
                <input
                    type="text"
                    pattern="[0-9]*"
                    inputMode="numeric"
                    id="venom-x-box-power"
                    value={powerRound || ""}
                    onInput={(e) => setPowerRound(readRound(e))}
                    placeholder="e.g. 3"
                    autocomplete="off"
                />
            </div>

            <div className="solver-stack">
                {Array.from({ length: buttonCount }, (_, i) => (
                    <div className="solver-slot-row" key={i}>
                        <span className="solver-slot-row__label">Button {i + 1}</span>
                        <div className="solver-swatch-row" role="radiogroup" aria-label={`Button ${i + 1} color`}>
                            {COLORS.map((color) => {
                                const isSelected = selectedColors[i] === color;
                                return (
                                    <button
                                        key={color}
                                        type="button"
                                        role="radio"
                                        aria-checked={isSelected}
                                        aria-label={color}
                                        className={`solver-color-swatch${isSelected ? " is-selected" : ""}`}
                                        style={{ "--swatch-color": COLOR_SWATCH[color] } as preact.JSX.CSSProperties}
                                        onClick={() => handleColorChange(i, color)}
                                    />
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            <div className="solver-output is-recalc" key={calcKeyRef.current} aria-live="polite">
                <p style={resultColor ? { color: resultColor } : undefined}>
                    {result ? `Press ${result}` : "Enter both rounds to solve the box"}
                </p>
            </div>
        </div>
    );
}