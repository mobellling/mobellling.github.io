import type { Post } from '~/types';

export function splitChapters(html: string) {
  // Preserve the author's heading and Astro's anchor. Chinese chapters use
  // their order in the text, with chapter-0 reserved for a preface.
  const headings = [
    ...html.matchAll(/<h2 id="[^"]+">(序|(?:(\d+)|[一二三四五六七八九十百零〇两]+)[.．、]\s*[^<]+)<\/h2>/g),
  ];
  if (!headings.length) throw new Error('Expected numbered h2 headings in chaptered post');
  const parts = [0, ...headings.map((h) => h.index)].map((start, i, starts) => html.slice(start, starts[i + 1]));
  const anchors = new Map<string, number>();
  const titles = headings.map((h) => h[1]);
  const offset = titles[0] === '序' ? 0 : 1;
  const paths = headings.map((h, i) => 'chapter-' + (h[2] ?? i + offset));
  if (new Set(paths).size !== paths.length) throw new Error('Duplicate chapter number');
  parts.forEach((part, i) => {
    for (const m of part.matchAll(/<h[1-6] id="([^"]+)"/g)) anchors.set(m[1], i);
  });
  return parts.map((part, i) => {
    const path = (n: number) => (i ? '../' : './') + (n ? paths[n - 1] + '/' : '');
    const body = part.replace(/href="#([^"]+)"/g, (original, hash: string) => {
      const target = anchors.get(decodeURIComponent(hash));
      if (target === undefined || target === i) return original;
      return 'href="' + path(target) + '#' + hash + '"';
    });
    return {
      path: paths[i - 1],
      title: titles[i - 1],
      html: body,
      contents:
        i === 0 && !/<h2 id="目录">/.test(body) ? titles.map((title, j) => ({ title, href: path(j + 1) })) : undefined,
      previous: i > 1 ? { href: path(i - 1), title: titles[i - 2] } : undefined,
      next: i < headings.length ? { href: path(i + 1), title: titles[i] } : undefined,
      redirects: i ? undefined : Object.fromEntries([...anchors].filter(([, n]) => n).map(([id, n]) => [id, path(n)])),
    };
  });
}

export function expandChapters(post: Post): Post[] {
  if (!post.sections) return [post];
  return post.sections.map(({ path, title, html, ...navigation }) => ({
    ...post,
    readingTime: undefined,
    Content: undefined,
    sections: undefined,
    title: path ? title + ' · ' + post.title : post.title,
    permalink: path ? post.permalink + '/' + path : post.permalink,
    chapter: { ...navigation, html, isIndex: !path },
  }));
}
