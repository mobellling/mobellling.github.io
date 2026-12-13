export function hasLocaleVariants(path: string) {
  return !/^\/(?:thank-you|privacy|terms|404(?:\.html)?|classroom(?:_view)?)\/?$/.test(path);
}
