import React, {type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import styles from './styles.module.css';

type Props = {
  to: string;
  title: string;
  description?: string;
  image?: string;
  /** Short text for the tile shown when there is no image. */
  tile: ReactNode;
  meta: ReactNode;
  footer?: ReactNode;
};

// One compact row of the blog list: a post, or a whole series.
export default function BlogRow(props: Props): React.JSX.Element {
  const {to, title, description, image, tile, meta, footer} = props;
  return (
    <article className={styles.row}>
      {image ? (
        <img className={styles.thumb} src={image} alt="" loading="lazy" />
      ) : (
        <div className={styles.thumb} aria-hidden="true">
          {tile}
        </div>
      )}
      <div className={styles.text}>
        <div className={styles.meta}>{meta}</div>
        <h2 className={styles.title}>
          <Link to={to}>{title}</Link>
        </h2>
        <p className={styles.description}>{description}</p>
        {footer && <div className={styles.meta}>{footer}</div>}
      </div>
    </article>
  );
}
