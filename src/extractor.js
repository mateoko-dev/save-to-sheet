// Injected into the active tab with chrome.scripting.executeScript({ files: [...] }).
// The value of the last expression is returned to the extension.
// Order of sources: JSON-LD (schema.org Product) -> microdata -> Open Graph / meta -> DOM heuristics.
(() => {
  const clean = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : v);
  const first = (...vals) => vals.find((v) => v !== undefined && v !== null && String(v).trim() !== '');
  const meta = (name) => {
    const el = document.querySelector(`meta[property="${name}"], meta[name="${name}"], meta[itemprop="${name}"]`);
    return el ? clean(el.getAttribute('content')) : undefined;
  };
  const abs = (u) => {
    if (!u) return undefined;
    try { return new URL(u, location.href).href; } catch { return undefined; }
  };

  // SKU printed on the page, e.g. "SKU: 90327-5104" or "Item # AB-12".
  const pageSku = () => {
    const text = document.body ? (document.body.innerText || document.body.textContent || '') : '';
    // the code must contain a digit, so words like "SKU number" are skipped
    const m = text.match(/\b(?:SKU|Item\s*#|Art(?:icle)?\.?\s*(?:No\.?|#))\s*[:#]?\s*((?=[A-Z._\/-]*\d)[A-Z0-9][A-Z0-9._\/-]{2,40})/i);
    return m ? m[1] : undefined;
  };

  // "1.299,00" -> 1299, "$1,299.00" -> 1299, "1 299" -> 1299
  const parsePrice = (raw) => {
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw === 'number') return raw;
    let s = String(raw).replace(/[^\d.,]/g, '');
    if (!s) return undefined;
    const lastDot = s.lastIndexOf('.');
    const lastComma = s.lastIndexOf(',');
    if (lastDot > -1 && lastComma > -1) {
      // the later separator is the decimal one
      s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (lastComma > -1) {
      // "12,50" decimal vs "1,299" thousands
      s = /,\d{2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
    } else if ((s.match(/\./g) || []).length > 1) {
      s = s.replace(/\./g, '');
    }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : undefined;
  };

  // ---------- 1. JSON-LD ----------
  const fromJsonLd = () => {
    const nodes = [];
    const walk = (x) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(walk);
      nodes.push(x);
      if (x['@graph']) walk(x['@graph']);
      if (x.hasVariant) walk(x.hasVariant);
      if (x.mainEntity) walk(x.mainEntity);
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
      try { walk(JSON.parse(s.textContent)); } catch { /* broken JSON-LD is common, skip */ }
    });
    const isType = (n, t) => [].concat(n['@type'] || []).some((x) => String(x).toLowerCase() === t);
    const product =
      nodes.find((n) => isType(n, 'product') && n.name) ||
      nodes.find((n) => isType(n, 'productgroup')) ||
      nodes.find((n) => isType(n, 'product'));
    if (!product) return null;
    const variant = product.hasVariant ? [].concat(product.hasVariant)[0] || {} : {};

    // Many stores list one Offer per variant (size/colour), each with its own SKU.
    // Pick the variant the visitor has selected: its SKU appears in the URL or next to "SKU" on the page.
    const offerSku = (o) => o && (o.sku || (o.itemOffered && o.itemOffered.sku));
    let offers = product.offers;
    if (Array.isArray(offers)) {
      const hints = [decodeURIComponent(location.href), pageSku() || ''].join(' ');
      offers = offers.find((o) => offerSku(o) && hints.includes(offerSku(o))) || offers[0];
    }
    if (offers && isType(offers, 'aggregateoffer')) {
      offers = { price: first(offers.lowPrice, offers.price), priceCurrency: offers.priceCurrency, availability: offers.availability };
    }
    if (!offers && variant.offers) offers = [].concat(variant.offers)[0];
    const image = [].concat(product.image || variant.image || [])[0];
    // A variant inside a ProductGroup often has no brand of its own: take it from the group.
    const group = nodes.find((n) => isType(n, 'productgroup') && [].concat(n.hasVariant || []).includes(product));
    const brandNode = product.brand || (group && group.brand);
    const brand = brandNode && (typeof brandNode === 'string' ? brandNode : brandNode.name);

    return {
      name: clean(product.name),
      price: parsePrice(offers && first(offers.price, offers.lowPrice, offers.priceSpecification && offers.priceSpecification.price)),
      currency: offers && offers.priceCurrency,
      sku: clean(first(offerSku(offers), product.sku, product.mpn, product.gtin13, product.gtin, variant.sku)),
      brand: clean(brand),
      image: abs(typeof image === 'string' ? image : image && (image.url || image.contentUrl)),
      availability: offers && offers.availability ? String(offers.availability).split('/').pop() : undefined,
      source: 'json-ld'
    };
  };

  // ---------- 2. Microdata ----------
  const fromMicrodata = () => {
    const root = document.querySelector('[itemtype*="schema.org/Product" i]');
    if (!root) return null;
    const prop = (p) => {
      const el = root.querySelector(`[itemprop="${p}"]`);
      if (!el) return undefined;
      return clean(el.getAttribute('content') || el.getAttribute('src') || el.getAttribute('href') || el.textContent);
    };
    return {
      name: prop('name'),
      price: parsePrice(prop('price')),
      currency: prop('priceCurrency'),
      sku: prop('sku') || prop('mpn'),
      brand: prop('brand'),
      image: abs(prop('image')),
      availability: prop('availability') ? prop('availability').split('/').pop() : undefined,
      source: 'microdata'
    };
  };

  // ---------- 3. Meta tags ----------
  const fromMeta = () => ({
    name: first(meta('og:title'), meta('twitter:title')),
    price: parsePrice(first(meta('product:price:amount'), meta('og:price:amount'))),
    currency: first(meta('product:price:currency'), meta('og:price:currency')),
    image: abs(first(meta('og:image'), meta('twitter:image'))),
    brand: meta('product:brand'),
    source: 'meta'
  });

  // ---------- 4. DOM heuristics ----------
  const fromDom = () => {
    const h1 = document.querySelector('h1');
    const priceEl = document.querySelector(
      '[data-price], [class*="price" i]:not([class*="old" i]):not([class*="compare" i]):not([class*="was" i])'
    );
    const priceText = priceEl ? first(priceEl.getAttribute('data-price'), priceEl.textContent) : undefined;
    const img = document.querySelector('main img, [class*="product" i] img, img');
    const symbol = priceText && (String(priceText).match(/[$€£¥₴₫]/) || [])[0];
    const symbols = { $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₴': 'UAH', '₫': 'VND' };
    return {
      sku: pageSku(),
      name: h1 ? clean(h1.textContent) : clean(document.title),
      price: parsePrice(priceText),
      currency: symbol ? symbols[symbol] : undefined,
      image: img ? abs(img.currentSrc || img.src) : undefined,
      source: 'dom'
    };
  };

  const layers = [fromJsonLd(), fromMicrodata(), fromMeta(), fromDom()].filter(Boolean);
  const pick = (key) => first(...layers.map((l) => l[key]));
  const canonical = document.querySelector('link[rel="canonical"]');

  return {
    name: pick('name') || '',
    price: pick('price') ?? '',
    currency: (pick('currency') || '').toUpperCase(),
    sku: pick('sku') || '',
    brand: pick('brand') || '',
    image: pick('image') || '',
    availability: pick('availability') || '',
    url: abs(canonical && canonical.getAttribute('href')) || location.href,
    domain: location.hostname.replace(/^www\./, ''),
    source: (layers.find((l) => l.name || l.price) || {}).source || 'none',
    saved_at: new Date().toISOString()
  };
})();
