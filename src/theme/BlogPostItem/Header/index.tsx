import React from 'react';
import Link from '@docusaurus/Link';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import Header from '@theme-original/BlogPostItem/Header';
import {getSeries} from '../../../blogSeries';

// Shows which part of a series the reader landed on, above the post title.
export default function BlogPostItemHeader(): React.JSX.Element {
  const series = getSeries(useBlogPost().metadata);
  return (
    <>
      {series && (
        <p className="margin-bottom--sm">
          <Link to={`/blog?series=${series.key}`}>{series.title}</Link> · Part{' '}
          {series.part} of {series.parts.length}
        </p>
      )}
      <Header />
    </>
  );
}
