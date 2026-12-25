const parameters: Record<string, string[]> = {
  "/search/": ["q", "all"],
  "/projects/": ["q", "filter", "sort", "page"],
  "/blog/": ["q", "filter", "sort", "page"],
};

export function localizedLocation(
  current: URL,
  destination: URL,
  section: string,
  sourceHeadings: string[] = [],
  targetHeadings: string[] = [],
) {
  const target = new URL(destination);
  const route = current.pathname.replace(/^\/[a-z]{2}(?=\/)/, "");
  if (
    current.origin !== target.origin ||
    target.pathname.replace(/^\/[a-z]{2}(?=\/)/, "") !== route
  )
    return target.href;

  for (const key of parameters[route] ?? []) {
    const value = current.searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  if (section) {
    if (route.startsWith("/blog/") && route !== "/blog/") {
      const index = sourceHeadings.indexOf(section);
      if (index >= 0 && targetHeadings[index])
        target.hash = targetHeadings[index];
    } else {
      target.hash = section;
    }
  }
  return target.href;
}
