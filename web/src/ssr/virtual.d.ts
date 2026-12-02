declare module "virtual:blog-shells" {
  /** Prerendered /<language>/blog/index.html of this build, per language. */
  const shells: Partial<Record<"en" | "de" | "fr" | "ar", string>>;
  export default shells;
}
