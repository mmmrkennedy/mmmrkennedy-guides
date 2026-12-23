import { log } from "./core/logger";

/** 1 while New York is on daylight time, else 0. */
function isESTInDST(): number {
    const timeZoneName: string = new Date().toLocaleString("en-US", {
        timeZone: "America/New_York",
        timeZoneName: "short",
    });

    return Number(timeZoneName.includes("EDT"));
}

/**
 * In the reader's own clock format. 12-hour clocks drop whole-hour minutes
 * ("5 PM"); 24-hour clocks keep them ("17:00"), where a bare "17" reads oddly.
 */
function formatTime(format: Intl.DateTimeFormat, date: Date): string {
    const parts = format.formatToParts(date);
    const minute = parts.findIndex((p) => p.type === "minute");
    if (minute > 0 && parts[minute].value === "00" && parts.some((p) => p.type === "dayPeriod")) {
        // The separator before the minutes goes too.
        parts.splice(minute - 1, 2);
    }
    return parts.map((p) => p.value).join("");
}

document.addEventListener("DOMContentLoaded", function () {
    const timezone_element: HTMLElement | null = document.getElementById("timezone_conversion");

    if (!timezone_element) {
        log("error", "Timezone element not found!");
        return;
    }

    // 12 AM and 1 AM Eastern. EST is UTC-5.
    const easternOffset = 5 - isESTInDST();
    const start = new Date();
    start.setUTCHours(easternOffset, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    // Nothing to convert for a reader whose clock already matches Eastern time.
    if (start.getTimezoneOffset() === easternOffset * 60) return;

    const format = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
    timezone_element.innerHTML = ` (the equivalent in your local time is <strong>${formatTime(format, start)}</strong> to <strong>${formatTime(format, end)}</strong>)`;
});
