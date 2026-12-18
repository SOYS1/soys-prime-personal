export const withBase = (href: string) => {
  const base = import.meta.env.BASE_URL || '/';
  if (!href.startsWith('/')) return href;
  if (href === '/') return base;
  return `${base.replace(/\/$/, '')}${href}`;
};
