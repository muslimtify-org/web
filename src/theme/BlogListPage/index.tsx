import React, {useState} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {
  HtmlClassNameProvider,
  PageMetadata,
  ThemeClassNames,
} from '@docusaurus/theme-common';
import BlogLayout from '@theme/BlogLayout';
import BlogListPageStructuredData from '@theme/BlogListPage/StructuredData';
import BlogPostItems from '@theme/BlogPostItems';
import SearchMetadata from '@theme/SearchMetadata';
import type {Props} from '@theme/BlogListPage';
import {getSeries, type BlogSeries} from '../../blogSeries';
import BlogRow from '../../components/BlogRow';
import styles from './styles.module.css';

type Items = Props['items'];

function matches({content}: Items[number], words: string[]): boolean {
  const {title, description, tags} = content.metadata;
  const text = [title, description, ...tags.map((tag) => tag.label)]
    .join(' ')
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

/** One entry per series, in the order the posts are listed. */
function collectSeries(items: Items): {series: BlogSeries; posts: Items}[] {
  const found = new Map<string, {series: BlogSeries; posts: Items[number][]}>();
  for (const item of items) {
    const series = getSeries(item.content.metadata);
    if (!series) {
      continue;
    }
    const entry = found.get(series.key) ?? {series, posts: []};
    entry.posts.unshift(item); // Items are newest first, parts read oldest first.
    found.set(series.key, entry);
  }
  return [...found.values()];
}

function BlogListPageContent({
  metadata,
  items,
  sidebar,
  params,
}: Props & {params: URLSearchParams}) {
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);

  const allSeries = collectSeries(items);
  const open = allSeries.find(({series}) => series.key === params.get('series'));
  const inSeriesTab = params.has('series') || params.get('view') === 'series';
  const listSeries = inSeriesTab && !open;

  const posts = (open?.posts ?? items).filter((item) => matches(item, words));
  // A series matches when any of its posts does. Posts carry the series tag,
  // so its title is searched too.
  const seriesRows = allSeries.filter((entry) =>
    entry.posts.some((item) => matches(item, words)),
  );
  const count = listSeries ? seriesRows.length : posts.length;
  const seriesUrl = `${metadata.permalink}?view=series`;

  return (
    <BlogLayout sidebar={sidebar}>
      <h1>{metadata.blogTitle}</h1>
      <div className={styles.bar}>
        <nav className={styles.tabs} aria-label="Blog views">
          <Link
            to={metadata.permalink}
            className={clsx(styles.tab, !inSeriesTab && styles.active)}
            aria-current={inSeriesTab ? undefined : 'page'}>
            All
          </Link>
          <Link
            to={seriesUrl}
            className={clsx(styles.tab, inSeriesTab && styles.active)}
            aria-current={inSeriesTab ? 'page' : undefined}>
            Series
          </Link>
        </nav>
        <input
          type="search"
          className={styles.search}
          placeholder={open ? 'Search this series' : 'Search posts'}
          aria-label={open ? 'Search this series' : 'Search posts'}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {open && (
        <p className={styles.crumb}>
          <Link to={seriesUrl}>All series</Link> / {open.series.title}
        </p>
      )}
      <p role="status" className={count === 0 ? undefined : styles.srOnly}>
        {count === 0
          ? `No ${listSeries ? 'series' : 'posts'} match your search.`
          : words.length > 0 && `${count} found`}
      </p>
      {listSeries ? (
        seriesRows.map(({series, posts: [{content: first}]}) => (
          <BlogRow
            key={series.key}
            to={`${metadata.permalink}?series=${series.key}`}
            title={series.title}
            description={series.description}
            image={first.assets.image ?? first.frontMatter.image}
            tile={series.title.charAt(0)}
            meta={`Series · ${series.parts.length} parts`}
          />
        ))
      ) : (
        <BlogPostItems items={posts} />
      )}
    </BlogLayout>
  );
}

// vibekit: search covers the posts on the page, so the config sets
// postsPerPage to 'ALL'. Move to a search index past roughly 100 posts.
export default function BlogListPage(props: Props): React.JSX.Element {
  const {blogTitle, blogDescription} = props.metadata;
  const {search} = useLocation();
  // The server renders the All tab. Reading the URL only after hydration keeps
  // the first client render identical to the server HTML.
  const params = new URLSearchParams(useIsBrowser() ? search : '');
  return (
    <HtmlClassNameProvider
      className={clsx(
        ThemeClassNames.wrapper.blogPages,
        ThemeClassNames.page.blogListPage,
      )}>
      <PageMetadata title={blogTitle} description={blogDescription} />
      <SearchMetadata tag="blog_posts_list" />
      <BlogListPageStructuredData {...props} />
      {/* The key clears the search when a series is opened or closed. */}
      <BlogListPageContent
        key={params.get('series')}
        {...props}
        params={params}
      />
    </HtmlClassNameProvider>
  );
}
