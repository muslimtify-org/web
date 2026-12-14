import type {BlogPost} from '@docusaurus/plugin-content-blog';

export type BlogSeries = {
  /** The tag key, also used in the series URL. */
  key: string;
  title: string;
  description?: string;
  /** 1-based position of this post in the series. */
  part: number;
  parts: {title: string; permalink: string}[];
};

/** Reads the series that `attachSeries` stored on a post, if it belongs to one. */
export function getSeries(metadata: object): BlogSeries | undefined {
  return (metadata as {series?: BlogSeries}).series;
}

/**
 * Runs at build time (`processBlogPosts`). A post joins a series with
 * `series: <tag>` in its frontmatter. The tag must also be in the post's
 * `tags`, and its entry in blog/tags.yml gives the series title and
 * description. Parts are ordered by date.
 */
export async function attachSeries({
  blogPosts,
}: {
  blogPosts: BlogPost[];
}): Promise<void> {
  const groups = new Map<string, BlogPost[]>();
  for (const post of blogPosts) {
    const series = post.metadata.frontMatter.series;
    if (series === undefined || post.metadata.unlisted) {
      continue;
    }
    const key = String(series);
    groups.set(key, [...(groups.get(key) ?? []), post]);
  }

  for (const [key, posts] of groups) {
    posts.sort((a, b) => a.metadata.date.getTime() - b.metadata.date.getTime());
    const parts = posts.map(({metadata}) => ({
      title: metadata.title,
      permalink: metadata.permalink,
    }));
    posts.forEach(({metadata}, index) => {
      const tag = metadata.tags.find((t) => t.permalink.endsWith(`/${key}`));
      if (!tag) {
        throw new Error(
          `Blog post ${metadata.source} has "series: ${key}" but no "${key}" tag.`,
        );
      }
      const series: BlogSeries = {
        key,
        title: tag.label.trim(),
        description: tag.description,
        part: index + 1,
        parts,
      };
      Object.assign(metadata, {series});
    });
  }
}
