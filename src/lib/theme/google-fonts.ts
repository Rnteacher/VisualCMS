import {
  Alef,
  Assistant,
  Heebo,
  Noto_Sans_Hebrew,
  Rubik,
  Secular_One,
  Varela_Round,
} from "next/font/google";
import type { ThemeFontFamily } from "./font-options";

const heebo = Heebo({
  variable: "--font-heebo",
  subsets: ["hebrew", "latin"],
  display: "swap",
});

const assistant = Assistant({
  variable: "--font-assistant",
  subsets: ["hebrew", "latin"],
  display: "swap",
});

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["hebrew", "latin"],
  display: "swap",
});

const varelaRound = Varela_Round({
  variable: "--font-varela-round",
  subsets: ["hebrew", "latin"],
  weight: "400",
  display: "swap",
});

const secularOne = Secular_One({
  variable: "--font-secular-one",
  subsets: ["hebrew", "latin"],
  weight: "400",
  display: "swap",
});

const alef = Alef({
  variable: "--font-alef",
  subsets: ["hebrew", "latin"],
  weight: ["400", "700"],
  display: "swap",
});

const notoSansHebrew = Noto_Sans_Hebrew({
  variable: "--font-noto-sans-hebrew",
  subsets: ["hebrew", "latin"],
  display: "swap",
});

export const themeFontVariableClassName = [
  heebo.variable,
  assistant.variable,
  rubik.variable,
  varelaRound.variable,
  secularOne.variable,
  alef.variable,
  notoSansHebrew.variable,
].join(" ");

export const THEME_FONT_CSS_VARIABLES: Record<ThemeFontFamily, string> = {
  "'Heebo', sans-serif": "var(--font-heebo), 'Heebo', sans-serif",
  "'Assistant', sans-serif": "var(--font-assistant), 'Assistant', sans-serif",
  "'Rubik', sans-serif": "var(--font-rubik), 'Rubik', sans-serif",
  "'Varela Round', sans-serif":
    "var(--font-varela-round), 'Varela Round', sans-serif",
  "'Secular One', sans-serif":
    "var(--font-secular-one), 'Secular One', sans-serif",
  "'Alef', sans-serif": "var(--font-alef), 'Alef', sans-serif",
  "'Noto Sans Hebrew', sans-serif":
    "var(--font-noto-sans-hebrew), 'Noto Sans Hebrew', sans-serif",
};
