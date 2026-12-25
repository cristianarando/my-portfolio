import type { LanguageItem } from "../../../types";
export type { LanguageItem };

export const languages: LanguageItem[] = [
  {
    id: "es",
    name: "Spanish",
    description: "Native proficiency",
    fluency: "native",
    logo: "/src/assets/images/languages/spanish.png",
  },
  {
    id: "en",
    name: "English",
    description: "B2 · Upper intermediate",
    fluency: "B2",
    logo: "/src/assets/images/languages/english.png",
  },
];
