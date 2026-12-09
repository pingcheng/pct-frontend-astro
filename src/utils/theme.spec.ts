import { afterEach, describe, expect, it, vi } from "vitest";
import {
    applyTheme,
    buildPrePaintThemeScript,
    currentTheme,
    readTheme,
    THEME_STORAGE_KEY,
    writeTheme,
} from "./theme";

afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
});

describe("theme storage", () => {
    it("defaults to system when nothing is stored", () => {
        expect(readTheme()).toBe("system");
    });

    it("ignores unknown stored values", () => {
        localStorage.setItem(THEME_STORAGE_KEY, "sepia");
        expect(readTheme()).toBe("system");
    });

    it.each(["light", "dark"] as const)("round-trips %s", (theme) => {
        writeTheme(theme);
        expect(readTheme()).toBe(theme);
    });

    it("clears the stored choice for system", () => {
        writeTheme("dark");
        writeTheme("system");
        expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
    });
});

describe("applyTheme", () => {
    it("sets data-theme for an explicit choice and removes it for system", () => {
        const root = document.documentElement;
        applyTheme(root, "dark");
        expect(root.dataset.theme).toBe("dark");
        applyTheme(root, "system");
        expect(root.dataset.theme).toBeUndefined();
    });
});

describe("currentTheme", () => {
    it("reads the theme the page is showing, independent of storage", () => {
        const root = document.documentElement;
        expect(currentTheme(root)).toBe("system");
        applyTheme(root, "light");
        expect(currentTheme(root)).toBe("light");
        expect(readTheme()).toBe("system");
    });
});

describe("buildPrePaintThemeScript", () => {
    function runPrePaintScript() {
        new Function(buildPrePaintThemeScript())();
    }

    it.each(["light", "dark", "system"] as const)(
        "matches applyTheme/readTheme for %s",
        (theme) => {
            writeTheme(theme);
            runPrePaintScript();
            expect(currentTheme(document.documentElement)).toBe(readTheme());
        },
    );

    it("falls back to system for invalid or unreadable storage", () => {
        localStorage.setItem(THEME_STORAGE_KEY, "sepia");
        runPrePaintScript();
        expect(currentTheme(document.documentElement)).toBe("system");

        const getItemSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new DOMException("Blocked", "SecurityError");
        });
        try {
            applyTheme(document.documentElement, "dark");
            runPrePaintScript();
            expect(currentTheme(document.documentElement)).toBe("system");
        } finally {
            getItemSpy.mockRestore();
        }
    });

    it("carries live data-theme across astro:before-swap even when storage is empty", () => {
        runPrePaintScript();
        applyTheme(document.documentElement, "dark");

        const newDocument = document.implementation.createHTMLDocument();
        const event = new Event("astro:before-swap") as Event & { newDocument: Document };
        event.newDocument = newDocument;
        document.dispatchEvent(event);

        expect(currentTheme(newDocument.documentElement)).toBe("dark");
    });
});
