import { useEffect, useMemo, useState } from "preact/hooks";
import { useSolverReport } from "../solver-report";

type Sym = "." | "-";
type KeyName = "ARCHER" | "CROSS";
type NumberWord = "FIFTEEN" | "EIGHTEEN" | "TWENTY" | "TWENTYFIVE" | "THIRTY";
type Phase = "key" | "listen" | "input";

const MORSE: Record<string, string> = {
    A: ".-",   B: "-...", C: "-.-.", D: "-..",  E: ".",    F: "..-.",
    G: "--.",  H: "....", I: "..",   J: ".---", K: "-.-",  L: ".-..",
    M: "--",   N: "-.",   O: "---",  P: ".--.", Q: "--.-", R: ".-.",
    S: "...",  T: "-",    U: "..-",  V: "...-", W: ".--",  X: "-..-",
    Y: "-.--", Z: "--..",
};

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

interface Group {
    letter: string;
    symbols: Sym[];
}

function toGroups(word: string): Group[] {
    return [...word].map((letter) => ({ letter, symbols: [...MORSE[letter]] as Sym[] }));
}

function toFlat(word: string): Sym[] {
    return [...word].flatMap((letter) => [...MORSE[letter]] as Sym[]);
}

/* The terminal sends "KILLOVER" + one of two messages, Vigenere-keyed on the
   first terminal's word. */
function vigenere(plain: string, key: KeyName): string {
    return [...plain]
        .map((ch, i) => ALPHABET[(ALPHABET.indexOf(ch) + ALPHABET.indexOf(key[i % key.length])) % 26])
        .join("");
}

const PREAMBLE = "KILLOVER";
const NUMBERS: NumberWord[] = ["FIFTEEN", "EIGHTEEN", "TWENTY", "TWENTYFIVE", "THIRTY"];
const KEYS: KeyName[] = ["ARCHER", "CROSS"];

const NUMBER_LABEL: Record<NumberWord, string> = {
    FIFTEEN: "Fifteen",
    EIGHTEEN: "Eighteen",
    TWENTY: "Twenty",
    TWENTYFIVE: "Twenty-Five",
    THIRTY: "Thirty",
};

type Upgrade = "VENOMY" | "VENOMZ";

const UPGRADE_LABEL: Record<Upgrade, string> = { VENOMY: "Venom-Y", VENOMZ: "Venom-Z" };

/* morsecodemessagesarray in cp_final_venomx_quest.gsc. Each use of the terminal
   picks one at random, whichever upgrade you are on. */
const MESSAGES: [Upgrade, (n: NumberWord) => string][] = [
    ["VENOMY", (n) => n + "CRYPTIDS"],
    ["VENOMZ", (n) => n + "SPECIALZOMBIESAND" + n + "HIDDENFIGURES"],
];

interface Message {
    number: NumberWord;
    upgrade: Upgrade;
    flat: Sym[];
}

interface KeyPlan {
    openingGroups: Group[];
    openingFlat: Sym[];
    tailGroups: Record<NumberWord, Group[]>;
    messages: Message[];
}

function buildPlan(key: KeyName): KeyPlan {
    const opening = vigenere(PREAMBLE, key);
    const tailGroups = {} as Record<NumberWord, Group[]>;
    for (const n of NUMBERS) {
        tailGroups[n] = toGroups(vigenere(PREAMBLE + n, key).slice(PREAMBLE.length));
    }
    const messages = NUMBERS.flatMap((number) =>
        MESSAGES.map(([upgrade, body]) => ({
            number,
            upgrade,
            flat: toFlat(vigenere(PREAMBLE + body(number), key)),
        })),
    );
    return { openingGroups: toGroups(opening), openingFlat: toFlat(opening), tailGroups, messages };
}

const PLANS: Record<KeyName, KeyPlan> = { ARCHER: buildPlan("ARCHER"), CROSS: buildPlan("CROSS") };

/* Panel above Bombstoppers. Fifteen carries an "AR" prosign the others don't. */
const PANEL_WORDS: Record<NumberWord, string> = {
    FIFTEEN: "FIFTEENAR",
    EIGHTEEN: "EIGHTEEN",
    TWENTY: "TWENTY",
    TWENTYFIVE: "TWENTYFIVE",
    THIRTY: "THIRTY",
};

/* Stable identity for hook deps before a key is picked. */
const NO_SYMS: Sym[] = [];

const GLYPH: Record<Sym, string> = { ".": "●", "-": "▬" };
const SIDE: Record<Sym, string> = { ".": "Left", "-": "Right" };
const LENGTH_WORD: Record<Sym, string> = { ".": "short beep", "-": "long beep" };

function isPrefix(candidate: Sym[], taps: Sym[]): boolean {
    return taps.length <= candidate.length && taps.every((s, i) => s === candidate[i]);
}

function fitsKey(key: KeyName, taps: Sym[]): boolean {
    return PLANS[key].messages.some((m) => isPrefix(m.flat, taps));
}

interface StripProps {
    groups: Group[];
    progress: number;
    /* -1 when there is none. */
    badIndex: number;
    showLetters: boolean;
}

function SymbolStrip({ groups, progress, badIndex, showLetters }: StripProps) {
    let index = -1;
    return (
        <div className="morse-strip">
            {groups.map((group, gi) => (
                <div className="morse-group" key={`g-${gi}`}>
                    <div className="morse-group__syms">
                        {group.symbols.map((sym, si) => {
                            index++;
                            let state = "is-pending";
                            if (badIndex >= 0 && index === badIndex) state = "is-bad";
                            else if (index < progress) state = "is-done";
                            else if (index === progress) state = "is-current";
                            return (
                                <span className={`morse-sym ${state}`} key={`s-${gi}-${si}`}>
                                    {GLYPH[sym]}
                                </span>
                            );
                        })}
                    </div>
                    {showLetters && <span className="morse-group__letter">{group.letter}</span>}
                </div>
            ))}
        </div>
    );
}

interface TapPadsProps {
    onTap: (sym: Sym) => void;
    disabled?: boolean;
}

function TapPads({ onTap, disabled }: TapPadsProps) {
    return (
        <div className="solver-controls">
            {([".", "-"] as Sym[]).map((sym) => (
                <button
                    type="button"
                    key={sym}
                    className="morse-pad"
                    disabled={disabled}
                    aria-label={LENGTH_WORD[sym]}
                    onClick={() => onTap(sym)}
                >
                    <span className="morse-pad__glyph">{GLYPH[sym]}</span>
                    <span className="morse-pad__label">{sym === "." ? "Short" : "Long"}</span>
                    <span className="morse-pad__hint">
                        <kbd>{sym === "." ? "←" : "→"}</kbd>
                    </span>
                </button>
            ))}
        </div>
    );
}

interface Props {
    title?: string;
    /* Id of a <select> on the page holding ARCHER/CROSS; adopting it skips the key step. */
    keySelectId?: string;
}

export default function BeastVenomYMorseSolver({ title, keySelectId }: Props) {
    const [phase, setPhase] = useState<Phase>("key");
    const [keyTap, setKeyTap] = useState<Sym | null>(null);
    const [activeKey, setActiveKey] = useState<KeyName | null>(null);
    const [keyFromSelect, setKeyFromSelect] = useState(false);
    const [taps, setTaps] = useState<Sym[]>([]);
    const [chosenNumber, setChosenNumber] = useState<NumberWord | null>(null);
    const [peekNumber, setPeekNumber] = useState<NumberWord | null>(null);
    const [inputIndex, setInputIndex] = useState(0);

    /* Step and position are reported because the same beeps mean different
       things at each step. `peekNumber` is excluded: it changes nothing. */
    useSolverReport("BeastVenomYMorseSolver", () => ({
        Step: phase,
        Key: activeKey,
        "Key came from the page dropdown": keyFromSelect,
        "First beep": keyTap,
        "Beeps entered": taps.join(""),
        "Number locked in": chosenNumber,
        "Position within entry": inputIndex,
    }));

    useEffect(() => {
        if (!keySelectId) return;
        const select = document.getElementById(keySelectId) as HTMLSelectElement | null;
        if (!select) return;

        const adopt = () => {
            const value = select.value.toUpperCase();
            if (value !== "ARCHER" && value !== "CROSS") return;
            setActiveKey(value as KeyName);
            setKeyFromSelect(true);
            setKeyTap(null);
            setTaps([]);
            setChosenNumber(null);
            setInputIndex(0);
            setPhase("listen");
        };

        adopt();
        select.addEventListener("change", adopt);
        return () => select.removeEventListener("change", adopt);
    }, [keySelectId]);

    /* ARCHER's cipher opens short, CROSS's opens long. */
    const tappedKey: KeyName | null =
        keyTap === null ? null : keyTap === "." ? "ARCHER" : "CROSS";

    const plan = activeKey ? PLANS[activeKey] : null;
    const openingFlat = plan ? plan.openingFlat : NO_SYMS;
    const openingTaps = taps.slice(0, openingFlat.length);
    const openingBad = openingTaps.findIndex((s, i) => s !== openingFlat[i]);
    const numberTaps = taps.slice(openingFlat.length);
    const inOpening = taps.length < openingFlat.length;

    /* The Venom-Z key terminal sometimes plays an intel message instead of the
       key, so the first beep can name the wrong key. The openings split at beep 2. */
    useEffect(() => {
        if (phase !== "listen" || !activeKey) return;
        const other: KeyName = activeKey === "ARCHER" ? "CROSS" : "ARCHER";
        if (!fitsKey(activeKey, taps) && fitsKey(other, taps)) setActiveKey(other);
    }, [phase, activeKey, taps]);

    const alive = useMemo(() => {
        if (!plan || openingBad >= 0) return [];
        return plan.messages.filter((m) => isPrefix(m.flat, taps));
    }, [plan, openingBad, taps]);
    const aliveNumbers = NUMBERS.filter((n) => alive.some((m) => m.number === n));

    /* Settles a few beeps after the number, once the message type is clear. */
    const resolved =
        alive.length > 0 &&
        alive.every((m) => m.number === alive[0].number && m.upgrade === alive[0].upgrade)
            ? alive[0]
            : null;
    const noMatch = !inOpening && openingBad < 0 && alive.length === 0;

    const stageWord = chosenNumber ? PANEL_WORDS[chosenNumber] : "";
    const stageGroups = stageWord ? toGroups(stageWord) : [];
    const stageFlat = stageWord ? toFlat(stageWord) : [];
    const stageDone = stageWord !== "" && inputIndex >= stageFlat.length;

    const goToInput = (n: NumberWord) => {
        setChosenNumber(n);
        setInputIndex(0);
        setPhase("input");
    };

    const chooseKey = (k: KeyName) => {
        setActiveKey(k);
        setKeyFromSelect(false);
        setTaps([]);
        setPhase("listen");
    };

    /* Step 3 only counts taps; which pad is hit doesn't matter. */
    const advance = () => {
        if (!stageDone) setInputIndex((prev) => prev + 1);
    };

    const tap = (sym: Sym) => {
        /* Guarded here as well as on the pads so the keyboard can't add a second beep. */
        if (phase === "key") setKeyTap((prev) => prev ?? sym);
        else if (phase === "listen") setTaps((prev) => [...prev, sym]);
        else if (phase === "input") advance();
    };

    const undo = () => {
        if (phase === "key") setKeyTap(null);
        else if (phase === "listen") setTaps((prev) => prev.slice(0, -1));
        else if (phase === "input") setInputIndex((prev) => Math.max(0, prev - 1));
    };

    const resetAll = () => {
        setPhase(activeKey && keySelectId ? "listen" : "key");
        setKeyTap(null);
        if (!keySelectId) setActiveKey(null);
        setTaps([]);
        setChosenNumber(null);
        setInputIndex(0);
    };

    const handleKey = (key: string, event: { preventDefault: () => void }) => {
        if (key === "ArrowLeft" || key === ".") {
            event.preventDefault();
            tap(".");
        } else if (key === "ArrowRight" || key === "-") {
            event.preventDefault();
            tap("-");
        } else if (key === "Backspace") {
            event.preventDefault();
            undo();
        } else if (phase === "input" && (key === " " || key === "Enter")) {
            event.preventDefault();
            advance();
        }
    };

    const renderKeyPhase = () => (
        <>
            <p className="morse-step">Step 1 of 3 - Your key</p>
            <p className="solver-instructions">
                Enter the first element from the morse sequence from the terminal right of Bang Bangs. This will show you your key.
            </p>

            <div className={`solver-output morse-taps${keyTap === null ? " is-empty" : ""}`}>
                {keyTap === null ? "Waiting for the first beep…" : GLYPH[keyTap]}
            </div>

            {tappedKey && (
                <div className="morse-banner morse-banner--answer">Your key is {tappedKey}</div>
            )}

            <TapPads onTap={tap} disabled={keyTap !== null} />

            <div className="solver-controls">
                <button className="btn btn--solver" onClick={undo} disabled={keyTap === null}>
                    Undo
                </button>
                {tappedKey && (
                    <button className="btn btn--solver is-active" onClick={() => chooseKey(tappedKey)}>
                        Next
                    </button>
                )}
            </div>

            <div className="morse-skip">
                <span>Know your key already? Select it: </span>
                {KEYS.map((k) => (
                    <button type="button" className="morse-link" key={k} onClick={() => chooseKey(k)}>
                        {k}
                    </button>
                ))}
            </div>
        </>
    );

    const renderListenPhase = () => (
        <>
            <p className="morse-step">Step 2 of 3 - Code terminal below Bang Bangs - Key: {activeKey}</p>
            {keyFromSelect && (
                <p className="solver-instructions">
                    Step 1 (finding the Key) was autocompleted. {activeKey} came from the key dropdown above.
                </p>
            )}
            <p className="solver-instructions">Keep tapping along with every beep as you hear until the solver shows you your number.</p>
            {plan && (
                <SymbolStrip
                    groups={plan.openingGroups}
                    progress={taps.length}
                    badIndex={openingBad}
                    showLetters={false}
                />
            )}

            {openingBad >= 0 && (
                <p className="solver-error">
                    Beep {openingBad + 1} doesn&rsquo;t match. Undo, or reset and catch the next pass.
                </p>
            )}

            {!inOpening && openingBad < 0 && (
                <div className={`solver-output morse-taps${numberTaps.length === 0 ? " is-empty" : ""}`}>
                    {numberTaps.length === 0
                        ? "Waiting for the next beep…"
                        : numberTaps.map((s) => GLYPH[s]).join(" ")}
                </div>
            )}

            {!inOpening && openingBad < 0 && !resolved && aliveNumbers.length > 0 && plan && (
                <div className="morse-candidates">
                    <div className="morse-candidate-row">
                        <strong>Still possible:</strong>
                        {aliveNumbers.map((n) => (
                            <button
                                type="button"
                                className={`morse-chip${peekNumber === n ? " is-peeking" : ""}`}
                                key={n}
                                /* Without the pointerType guard, a tap runs the hover
                                   path too and the click toggles the preview back off. */
                                onPointerEnter={(e) => {
                                    if (e.pointerType === "mouse") setPeekNumber(n);
                                }}
                                onPointerLeave={(e) => {
                                    if (e.pointerType === "mouse")
                                        setPeekNumber((prev) => (prev === n ? null : prev));
                                }}
                                onClick={() => setPeekNumber((prev) => (prev === n ? null : n))}
                            >
                                {NUMBER_LABEL[n]}
                            </button>
                        ))}
                    </div>

                    {/* In the flow, not a tooltip: up to 31 beeps won't fit over
                        a panel this narrow. */}
                    <div className="solver-output morse-peek">
                        {peekNumber && aliveNumbers.includes(peekNumber) ? (
                            <>
                                <span className="morse-peek__label">
                                    {NUMBER_LABEL[peekNumber]} sounds like
                                </span>
                                <SymbolStrip
                                    groups={plan.tailGroups[peekNumber]}
                                    progress={numberTaps.length}
                                    badIndex={-1}
                                    showLetters={false}
                                />
                            </>
                        ) : (
                            <span className="morse-peek__hint">
                                Hover or tap a number to preview its beeps
                            </span>
                        )}
                    </div>
                </div>
            )}

            {noMatch && <p className="solver-error">No match. You missed a beep. Undo, or reset.</p>}

            {resolved && (
                <>
                    <div className="morse-banner morse-banner--answer">
                        {UPGRADE_LABEL[resolved.upgrade]} number: {NUMBER_LABEL[resolved.number]}
                    </div>
                    <p className="solver-instructions">
                        Need the other upgrade&rsquo;s number? Use the terminal again.
                    </p>
                    <div className="solver-controls">
                        <button className="btn btn--solver is-active" onClick={() => goToInput(resolved.number)}>Next</button>
                    </div>
                </>
            )}

            <TapPads onTap={tap} />

            <div className="solver-controls">
                <button className="btn btn--solver" onClick={undo} disabled={taps.length === 0}>
                    Undo
                </button>
                <button className="btn btn--solver" onClick={() => setTaps([])} disabled={taps.length === 0}>
                    Reset
                </button>
                <button className="btn btn--solver" onClick={resetAll}>
                    Change key
                </button>
            </div>

            <div className="morse-skip">
                <span>Know your number already? Select it:</span>
                {NUMBERS.map((n) => (
                    <button type="button" className="morse-link" key={n} onClick={() => goToInput(n)}>
                        {NUMBER_LABEL[n]}
                    </button>
                ))}
            </div>
        </>
    );

    const renderInputPhase = () => {
        if (!chosenNumber) return null;
        const currentSym = stageFlat[inputIndex];

        return (
            <>
                <p className="morse-step">
                    Step 3 of 3 - Panel above Bombstoppers - {NUMBER_LABEL[chosenNumber]}
                </p>
                <p className="solver-instructions">
                    Tap the button each time you press a button in-game to help you keep track of your input.
                </p>

                {!stageDone ? (
                    <button type="button" className="morse-current" onClick={() => tap(currentSym)}>
                        <span className="morse-current__glyph">{GLYPH[currentSym]}</span>
                        <span className="morse-current__label">{SIDE[currentSym]}</span>
                        <span className="morse-current__sub">{LENGTH_WORD[currentSym]}</span>
                    </button>
                ) : (
                    <div className="morse-banner morse-banner--answer">Done</div>
                )}

                <SymbolStrip groups={stageGroups} progress={inputIndex} badIndex={-1} showLetters={true} />

                <div className="solver-controls">
                    <button className="btn btn--solver" onClick={undo} disabled={inputIndex === 0}>
                        Undo
                    </button>
                    <button className="btn btn--solver" onClick={() => setInputIndex(0)} disabled={inputIndex === 0}>
                        Restart entry
                    </button>
                    <button className="btn btn--solver" onClick={() => setPhase("listen")}>
                        Back
                    </button>
                </div>
            </>
        );
    };

    return (
        <div
            className="solver-container solver-container--morse"
            data-phase={phase}
            tabIndex={0}
            onKeyDown={(e) => handleKey(e.key, e)}
        >
            {title && <h2 className="solver-title">{title}</h2>}
            {phase === "key" && renderKeyPhase()}
            {phase === "listen" && renderListenPhase()}
            {phase === "input" && renderInputPhase()}

        </div>
    );
}
