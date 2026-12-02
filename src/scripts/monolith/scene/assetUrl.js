export const assetUrl = (pathname) =>
  import.meta.env.BASE_URL + pathname.replace(/^\/+/, "");
