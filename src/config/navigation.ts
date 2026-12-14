import { getRelativeLocaleUrl } from "astro:i18n";
import { useTranslations, type Lang } from "../i18n/utils";

/** Shared destinations for the header and footer. Projects and blog have their own routes. */
export function navigation(lang: Lang, pathname: string) {
  const t = useTranslations(lang);
  const home = getRelativeLocaleUrl(lang, "");
  const section = (id: "about" | "education" | "experience" | "skills") => ({
    id,
    href: `${home}#${id}`,
    label: t(`nav.${id}`),
  });
  const page = (id: "projects" | "blog" | "uses") => ({
    id,
    href: getRelativeLocaleUrl(lang, id),
    label: t(`nav.${id}`),
  });
  return {
    isHome: pathname === home || pathname === home.replace(/\/$/, ""),
    home: { href: home, label: t("nav.home") },
    about: section("about"),
    education: section("education"),
    experience: section("experience"),
    projects: page("projects"),
    skills: section("skills"),
    blog: page("blog"),
    uses: page("uses"),
  };
}
