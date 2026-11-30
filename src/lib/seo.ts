export function updatePageMeta(title: string, description?: string) {
  if (typeof document === 'undefined') return;
  const fullTitle = title.includes('MultiShop') ? title : `${title} — MultiShop`;
  document.title = fullTitle;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector(selector) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  if (description) {
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  }
}
