import { visit, SKIP } from 'unist-util-visit';
import getReadingTime from 'reading-time';
import { toString } from 'mdast-util-to-string';
import type { RehypePlugin, RemarkPlugin } from '@astrojs/markdown-remark';

export const readingTimeRemarkPlugin: RemarkPlugin = () => {
  return function (tree, file) {
    const textOnPage = toString(tree);
    const readingTime = Math.ceil(getReadingTime(textOnPage).minutes);

    if (typeof file?.data?.astro?.frontmatter !== 'undefined') {
      file.data.astro.frontmatter.readingTime = readingTime;
    }
  };
};

export const responsiveTablesRehypePlugin: RehypePlugin = () => {
  return function (tree) {
    if (!tree.children) return;

    for (let i = 0; i < tree.children.length; i++) {
      const child = tree.children[i];

      if (child.type === 'element' && child.tagName === 'table') {
        tree.children[i] = {
          type: 'element',
          tagName: 'div',
          properties: {
            style: 'overflow:auto',
          },
          children: [child],
        };

        i++;
      }
    }
  };
};

// Leave chaptered notes as escaped TeX. Other posts still use server-side KaTeX.
export const markEquations: RehypePlugin = () => (tree, file) => {
  if (!file.data.astro?.frontmatter?.chapters) return;
  visit(tree, 'element', (node) => {
    const first = node.children[0];
    const display = node.tagName === 'pre';
    const code = display && first?.type === 'element' ? first : node;
    const classes = code.properties.className;
    if (code.tagName !== 'code' || !Array.isArray(classes) || !classes.includes('language-math')) return;
    const tex = code.children.map((child) => (child.type === 'text' ? child.value : '')).join('');
    node.tagName = display ? 'div' : 'span';
    node.properties = {
      className: ['notranslate'],
      'data-pagefind-ignore': '',
      'data-tex': display ? 'display' : 'inline',
    };
    node.children = [{ type: 'text', value: tex }];
    return SKIP;
  });
};
