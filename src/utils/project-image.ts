const covers = import.meta.glob<{ default: ImageMetadata }>(
  "/src/assets/images/projects/*.{jpeg,jpg,png,gif,webp}",
);

export async function loadProjectImage(path: string) {
  const load =
    covers[path] ?? covers["/src/assets/images/projects/my-portfolio.webp"]!;
  return (await load()).default;
}
