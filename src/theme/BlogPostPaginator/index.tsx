import React from 'react';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import BlogPostPaginator from '@theme-original/BlogPostPaginator';
import PaginatorNavLink from '@theme/PaginatorNavLink';
import type {Props} from '@theme/BlogPostPaginator';
import {getSeries} from '../../blogSeries';

// Posts in a series link to the neighboring parts. Others keep newer/older.
export default function BlogPostPaginatorWrapper(
  props: Props,
): React.JSX.Element {
  const series = getSeries(useBlogPost().metadata);
  if (!series) {
    return <BlogPostPaginator {...props} />;
  }
  const previous = series.parts[series.part - 2];
  const next = series.parts[series.part];
  return (
    <nav className="pagination-nav docusaurus-mt-lg" aria-label="Series parts">
      {previous && <PaginatorNavLink {...previous} subLabel="Previous part" />}
      {next && <PaginatorNavLink {...next} subLabel="Next part" isNext />}
    </nav>
  );
}
