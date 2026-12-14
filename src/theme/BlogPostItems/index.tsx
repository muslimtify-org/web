import React from 'react';
import type {Props} from '@theme/BlogPostItems';
import {getSeries} from '../../blogSeries';
import BlogRow from '../../components/BlogRow';

const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

// Compact rows, shared by the blog list, tag and author pages.
export default function BlogPostItems({items}: Props): React.JSX.Element {
  return (
    <>
      {items.map(({content}) => {
        const {metadata, assets, frontMatter} = content;
        const {permalink, title, description, date, readingTime} = metadata;
        const series = getSeries(metadata);
        return (
          <BlogRow
            key={permalink}
            to={permalink}
            title={title}
            description={description}
            image={assets.image ?? frontMatter.image}
            tile={series ? series.part : title.charAt(0)}
            meta={
              <>
                <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
                {readingTime !== undefined && (
                  <> · {Math.ceil(readingTime)} min read</>
                )}
              </>
            }
            footer={
              series &&
              `${series.title} · Part ${series.part} of ${series.parts.length}`
            }
          />
        );
      })}
    </>
  );
}
