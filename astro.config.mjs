import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import remarkGfm from 'remark-gfm';
import { unified } from '@astrojs/markdown-remark';
import { fileURLToPath } from 'node:url';

const legacyComponents = new Set(['SocialAccounts', 'Twemoji', 'UnsplashPhotoInfo', 'VideoInfo', 'MusicInfo', 'Image', 'GithubRepo']);
// Legacy fences use `java:Filename.java`; preserve the title in the article UI
// while giving the syntax highlighter a real language identifier.
function legacyCodeLanguages() {
  return (tree) => {
    function walk(node) {
      if (node.type === 'code' && node.lang?.includes(':')) node.lang = node.lang.split(':')[0];
      // React MDX used htmlFor; native Astro HTML needs the real attribute.
      node.attributes?.forEach(attribute => {
        if (attribute.type === 'mdxJsxAttribute' && attribute.name === 'htmlFor') attribute.name = 'for';
      });
      node.children?.forEach(walk);
    }
    walk(tree);
  };
}
export default defineConfig({
  site: 'https://www.lavkushmaurya.in',
  adapter: vercel(),
  integrations: [mdx(), sitemap({ filter: url => !/^\/(?:404(?:\.html)?|todo|blog\/page\/1)\/?$/.test(new URL(url).pathname) })],
  markdown: { processor: unified({ remarkPlugins: [remarkGfm, legacyCodeLanguages] }), shikiConfig: { theme: 'github-dark' } },
  vite: {
    plugins: [{
      name: 'legacy-mdx-component-imports',
      enforce: 'pre',
      resolveId(source, importer) {
        if (!importer?.includes('.mdx')) return;
        if (/^(Author|Resume|Contact|Post|PostSimple|Snippet|List)Layout$/.test(source)) return fileURLToPath(new URL('./src/components/content/LegacyLayout.astro', import.meta.url));
        if (!source.startsWith('./')) return;
        const name = source.slice(2).replace(/\.(tsx|jsx|astro)$/, '');
        if (legacyComponents.has(name)) return fileURLToPath(new URL(`./src/components/content/${name}.astro`, import.meta.url));
      },
    }],
  },
});
