const SKIP_TAGS = new Set([
  'CODE',
  'PRE',
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'SVG',
  'MATH',
  'TEXTAREA',
  'INPUT',
  'TIME',
]);

const SEPARATOR = '\n\u2063\n';
const MAX_CHUNK_CHARS = 1600;

export function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (
      cur.classList.contains('katex') ||
      cur.classList.contains('katex-display') ||
      cur.classList.contains('notranslate') ||
      cur.getAttribute('translate') === 'no'
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

export function collectTranslatableTextNodes(roots: Element[]): Text[] {
  const nodes: Text[] = [];
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (shouldSkipElement(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
  }
  return nodes;
}

async function translateWithChromeAI(
  texts: string[],
  sourceLang: string,
  targetLang: string
): Promise<string[] | null> {
  try {
    const win = window as unknown as {
      Translator?: {
        create: (opts: { sourceLanguage: string; targetLanguage: string }) => Promise<{
          translate: (text: string) => Promise<string>;
        }>;
      };
    };
    if (!win.Translator?.create) return null;
    const translator = await win.Translator.create({
      sourceLanguage: sourceLang === 'zh-CN' ? 'zh' : sourceLang,
      targetLanguage: targetLang.split('-')[0],
    });
    const out: string[] = [];
    for (const text of texts) {
      out.push(await translator.translate(text));
    }
    return out;
  } catch {
    return null;
  }
}

async function translateChunkGoogle(text: string, targetLang: string): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
    targetLang
  )}&dt=t&q=${encodeURIComponent(text)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data?.[0])) throw new Error('Invalid response');
    return (data[0] as Array<[string]>).map((seg) => seg[0] ?? '').join('');
  } finally {
    clearTimeout(timer);
  }
}

export async function translateTextBatch(
  texts: string[],
  sourceLang: string,
  targetLang: string
): Promise<string[]> {
  if (texts.length === 0) return [];

  const aiResult = await translateWithChromeAI(texts, sourceLang, targetLang);
  if (aiResult && aiResult.length === texts.length) {
    return aiResult;
  }

  const results: string[] = new Array(texts.length);
  let batchIndices: number[] = [];
  let batchChars = 0;

  const flushBatch = async () => {
    if (batchIndices.length === 0) return;
    const joined = batchIndices.map((idx) => texts[idx]).join(SEPARATOR);
    const translatedJoined = await translateChunkGoogle(joined, targetLang);
    const parts = translatedJoined.split(/\n?\u2063\n?/);

    if (parts.length === batchIndices.length) {
      batchIndices.forEach((idx, i) => {
        results[idx] = parts[i];
      });
    } else {
      await Promise.all(
        batchIndices.map(async (idx) => {
          results[idx] = await translateChunkGoogle(texts[idx], targetLang);
        })
      );
    }
    batchIndices = [];
    batchChars = 0;
  };

  for (let i = 0; i < texts.length; i++) {
    const len = texts[i].length;
    if (batchChars + len + SEPARATOR.length > MAX_CHUNK_CHARS && batchIndices.length > 0) {
      await flushBatch();
    }
    batchIndices.push(i);
    batchChars += len + SEPARATOR.length;
  }
  await flushBatch();
  return results;
}

export async function translateRootsWithCache(
  roots: Element[],
  cacheKey: string,
  sourceLang: string,
  targetLang: string
): Promise<{ nodes: Text[]; originals: string[]; translated: string[] }> {
  const nodes = collectTranslatableTextNodes(roots);
  const originals = nodes.map((n) => n.nodeValue || '');
  if (nodes.length === 0) return { nodes, originals, translated: [] };

  let translated: string[] | null = null;
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length === originals.length) {
        translated = parsed;
      }
    }
  } catch {
    // ignore storage errors
  }

  if (!translated) {
    translated = await translateTextBatch(originals, sourceLang, targetLang);
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify(translated));
    } catch {
      // ignore quota errors
    }
  }

  nodes.forEach((node, idx) => {
    if (translated && translated[idx] !== undefined) {
      node.nodeValue = translated[idx];
    }
  });

  return { nodes, originals, translated };
}
