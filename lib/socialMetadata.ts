import type { Metadata } from 'next';
import { SITE_DESCRIPTION, SITE_NAME, SITE_SOCIAL_IMAGE_URL, SITE_URL } from '@/lib/siteConfig';

// Next.js replaces nested route metadata rather than merging its fields.
// Give each public route a complete share card so its own URL/title cannot
// accidentally remove the image inherited from the root layout.
export function withSocialPreview(metadata: Metadata): Metadata {
  const title = typeof metadata.title === 'string'
    ? metadata.title
    : metadata.title && 'absolute' in metadata.title ? metadata.title.absolute : SITE_NAME;
  const description = metadata.description || SITE_DESCRIPTION;
  const images = metadata.openGraph?.images || [{
    url: new URL(SITE_SOCIAL_IMAGE_URL, SITE_URL).href,
    width: 1200,
    height: 630,
    alt: `${SITE_NAME} eyewear and accessories`,
  }];
  const openGraph = {
    title,
    description,
    siteName: SITE_NAME,
    locale: 'en_NG',
    type: 'website' as const,
    ...metadata.openGraph,
    images,
  };
  return {
    ...metadata,
    openGraph,
    twitter: {
      card: 'summary_large_image',
      title: openGraph.title,
      description: openGraph.description,
      ...metadata.twitter,
      images: metadata.twitter?.images || images,
    },
  };
}
