const SKIP_TAGS = new Set(['CODE', 'PRE', 'SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'MATH', 'TEXTAREA', 'INPUT', 'TIME']);

const MAX_MS_BATCH_ITEMS = 25;
const MAX_MS_BATCH_CHARS = 4000;
const MAX_FALLBACK_CHUNK_CHARS = 450;

let navigation = new AbortController();
document.addEventListener('astro:before-swap', () => {
  navigation.abort();
  navigation = new AbortController();
});

let cachedMsToken: { token: string; expiresAt: number } | null = null;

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
  targetLang: string,
  signal: AbortSignal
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
      targetLanguage: targetLang.startsWith('zh') ? targetLang : targetLang.split('-')[0],
    });
    const out: string[] = [];
    for (const text of texts) {
      signal.throwIfAborted();
      out.push(await translator.translate(text));
    }
    return out;
  } catch {
    return null;
  }
}

function toMsLang(lang: string): string {
  if (lang === 'zh-CN') return 'zh-Hans';
  if (lang === 'zh-TW') return 'zh-Hant';
  return lang;
}

async function getMicrosoftAuthToken(signal: AbortSignal): Promise<string> {
  if (cachedMsToken && Date.now() < cachedMsToken.expiresAt) {
    return cachedMsToken.token;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://edge.microsoft.com/translate/auth', {
      signal: AbortSignal.any([controller.signal, signal]),
    });
    if (!res.ok) throw new Error(`Microsoft auth HTTP ${res.status}`);
    const token = (await res.text()).trim();
    if (!token) throw new Error('Empty Microsoft auth token');
    cachedMsToken = {
      token,
      expiresAt: Date.now() + 5 * 60 * 1000,
    };
    return token;
  } finally {
    clearTimeout(timer);
  }
}

async function translateBatchMicrosoft(texts: string[], targetLang: string, signal: AbortSignal): Promise<string[]> {
  const token = await getMicrosoftAuthToken(signal);
  const to = toMsLang(targetLang);
  const results: string[] = new Array(texts.length);

  let batchIndices: number[] = [];
  let batchChars = 0;

  const flushBatch = async () => {
    if (batchIndices.length === 0) return;
    const body = batchIndices.map((idx) => ({ Text: texts[idx] }));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const url = `https://api-edge.cognitive.microsofttranslator.com/translate?from=&to=${encodeURIComponent(
        to
      )}&api-version=3.0&includeSentenceLength=true`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.any([controller.signal, signal]),
      });
      if (!res.ok) throw new Error(`Microsoft translate HTTP ${res.status}`);
      const data = (await res.json()) as Array<{ translations?: Array<{ text?: string }> }>;
      if (!Array.isArray(data) || data.length !== batchIndices.length) {
        throw new Error('Invalid Microsoft translate response');
      }
      batchIndices.forEach((idx, i) => {
        results[idx] = data[i]?.translations?.[0]?.text ?? texts[idx];
      });
    } finally {
      clearTimeout(timer);
    }
    batchIndices = [];
    batchChars = 0;
  };

  for (let i = 0; i < texts.length; i++) {
    const len = texts[i].length;
    if (
      (batchIndices.length >= MAX_MS_BATCH_ITEMS || batchChars + len > MAX_MS_BATCH_CHARS) &&
      batchIndices.length > 0
    ) {
      await flushBatch();
    }
    batchIndices.push(i);
    batchChars += len;
  }
  await flushBatch();
  return results;
}

function toMyMemoryLang(lang: string): string {
  if (lang === 'zh-Hans') return 'zh-CN';
  if (lang === 'zh-Hant') return 'zh-TW';
  return lang;
}

async function translateSingleMyMemory(
  text: string,
  sourceLang: string,
  targetLang: string,
  signal: AbortSignal
): Promise<string> {
  const sl = toMyMemoryLang(sourceLang);
  const tl = toMyMemoryLang(targetLang);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    text.slice(0, MAX_FALLBACK_CHUNK_CHARS)
  )}&langpair=${encodeURIComponent(`${sl}|${tl}`)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: AbortSignal.any([controller.signal, signal]) });
    if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    if (typeof translated !== 'string' || !translated) throw new Error('Invalid MyMemory response');
    return translated;
  } finally {
    clearTimeout(timer);
  }
}

async function translateBatchMyMemory(
  texts: string[],
  sourceLang: string,
  targetLang: string,
  signal: AbortSignal
): Promise<string[]> {
  const results: string[] = [];
  for (const text of texts) {
    if (text.length <= MAX_FALLBACK_CHUNK_CHARS) {
      results.push(await translateSingleMyMemory(text, sourceLang, targetLang, signal));
    } else {
      const parts: string[] = [];
      for (let i = 0; i < text.length; i += MAX_FALLBACK_CHUNK_CHARS) {
        parts.push(
          await translateSingleMyMemory(text.slice(i, i + MAX_FALLBACK_CHUNK_CHARS), sourceLang, targetLang, signal)
        );
      }
      results.push(parts.join(''));
    }
  }
  return results;
}

export async function translateTextBatch(
  texts: string[],
  sourceLang: string,
  targetLang: string,
  signal: AbortSignal
): Promise<string[]> {
  if (texts.length === 0) return [];

  // 1. Chrome / Edge built-in local AI Translator API (if available)
  const aiResult = await translateWithChromeAI(texts, sourceLang, targetLang, signal);
  if (aiResult && aiResult.length === texts.length) {
    return aiResult;
  }

  signal.throwIfAborted();
  // 2. Microsoft Edge Translator API v3
  try {
    return await translateBatchMicrosoft(texts, targetLang, signal);
  } catch {
    signal.throwIfAborted();
    // 3. Fallback to MyMemory (CORS-enabled, works in mainland China)
    return await translateBatchMyMemory(texts, sourceLang, targetLang, signal);
  }
}

export async function translateCached(
  originals: string[],
  scope: string,
  sourceLang: string,
  targetLang: string,
  preview?: (values: string[]) => void
) {
  const signal = navigation.signal;
  const bytes = new TextEncoder().encode(JSON.stringify(originals));
  const digest = await crypto.subtle?.digest('SHA-256', bytes);
  const key =
    digest && ['aw:v2', scope, sourceLang, targetLang, Array.from(new Uint8Array(digest)).join('.')].join(':');
  signal.throwIfAborted();
  try {
    if (key) {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (Array.isArray(cached) && cached.length === originals.length && cached.every((t) => typeof t === 'string'))
        return cached as string[];
    }
  } catch {
    /* Storage can be unavailable. */
  }
  const translated: string[] = [];
  // Show the title, summary and first paragraphs before waiting for a long chapter.
  if (preview && originals.length > 25) {
    translated.push(...(await translateTextBatch(originals.slice(0, 25), sourceLang, targetLang, signal)));
    signal.throwIfAborted();
    preview(translated);
  }
  translated.push(...(await translateTextBatch(originals.slice(translated.length), sourceLang, targetLang, signal)));
  signal.throwIfAborted();
  try {
    if (key) sessionStorage.setItem(key, JSON.stringify(translated));
  } catch {
    /* quota */
  }
  return translated;
}

export async function translateRootsWithCache(roots: Element[], scope: string, sourceLang: string, targetLang: string) {
  const nodes = collectTranslatableTextNodes(roots);
  if (!nodes.length) return;
  const values = await translateCached(
    nodes.map((node) => node.data),
    scope,
    sourceLang,
    targetLang
  );
  nodes.forEach((node, i) => {
    node.data = values[i];
  });
}
