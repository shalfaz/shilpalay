/**
 * CDN Configuration and Utilities
 *
 * Cloudinary transforms deliver resized WebP/AVIF (`f_auto,q_auto`) from the CDN
 * so the browser never downloads full-resolution originals.
 */

export const PRESET_MAX_WIDTH = {
  thumbnail: 400,
  card: 700,
  category: 700,
  half: 1000,
  gallery: 1200,
  hero: 1600,
  banner: 1600,
  default: 1200,
};

export function isCloudinaryUploadUrl(url) {
  return (
    typeof url === 'string' &&
    url.includes('res.cloudinary.com') &&
    url.includes('/upload/')
  );
}

/**
 * Get CDN URL for static assets
 * @param {string} path - Asset path
 * @returns {string} - Full CDN URL
 */
export function getCDNUrl(path) {
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  const cdnBase = process.env.NEXT_PUBLIC_CDN_URL || '';

  if (!cdnBase) {
    return `/${cleanPath}`;
  }

  const base = cdnBase.endsWith('/') ? cdnBase.slice(0, -1) : cdnBase;
  return `${base}/${cleanPath}`;
}

/**
 * Strip previously injected Cloudinary transforms so we can re-apply cleanly.
 */
function stripCloudinaryTransforms(imageUrl) {
  return imageUrl.replace(/\/upload\/([^/]+)\//, (match, segment) => {
    const isTransform =
      segment.includes(',') ||
      /^(f_|c_|w_|h_|q_|fl_)/.test(segment);
    return isTransform ? '/upload/' : match;
  });
}

/**
 * Get optimized image URL with Cloudinary transformations.
 * Strictly transforms URLs containing both `res.cloudinary.com` and `/upload/`.
 */
export function getOptimizedImageUrl(imageUrl, options = {}) {
  if (!imageUrl) return '';

  if (!isCloudinaryUploadUrl(imageUrl)) {
    return imageUrl;
  }

  const {
    width,
    height,
    quality = 'auto',
    format = 'auto',
    crop = 'limit',
  } = options;

  const transformations = [];
  if (format) transformations.push(`f_${format}`);
  if (quality !== undefined && quality !== null) {
    transformations.push(`q_${quality}`);
  }
  if (crop) transformations.push(`c_${crop}`);
  if (width) transformations.push(`w_${Math.round(width)}`);
  if (height) transformations.push(`h_${Math.round(height)}`);

  if (transformations.length === 0) return imageUrl;

  const cleaned = stripCloudinaryTransforms(imageUrl);
  return cleaned.replace('/upload/', `/upload/${transformations.join(',')}/`);
}

/**
 * Build a Next.js Image loader capped to a preset's max width (e.g. w_1600 hero, w_700 card).
 * Non-Cloudinary URLs pass through unchanged.
 */
export function createCloudinaryLoader(sizePreset = 'default') {
  const maxWidth = PRESET_MAX_WIDTH[sizePreset] || PRESET_MAX_WIDTH.default;
  return ({ src, width }) => {
    if (!src) return src;
    if (isCloudinaryUploadUrl(src)) {
      return getOptimizedImageUrl(src, {
        width: Math.min(width || maxWidth, maxWidth),
        quality: 'auto',
        format: 'auto',
        crop: 'limit',
      });
    }
    return src;
  };
}

/**
 * Default Next.js Image loader — builds responsive Cloudinary URLs for srcSet.
 * Non-Cloudinary URLs pass through unchanged.
 */
export function cloudinaryLoader({ src, width }) {
  if (!src) return src;

  if (isCloudinaryUploadUrl(src)) {
    return getOptimizedImageUrl(src, {
      width: Math.min(width || 1600, 1600),
      quality: 'auto',
      format: 'auto',
      crop: 'limit',
    });
  }

  return src;
}

/**
 * Generate responsive image sizes
 * @param {string} breakpoint - Breakpoint name
 * @returns {string} - Sizes attribute value
 */
export function getResponsiveSizes(breakpoint = 'default') {
  const sizes = {
    thumbnail: '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px',
    card: '(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 350px',
    category: '(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 400px',
    half: '(max-width: 768px) 100vw, 50vw',
    hero: '100vw',
    banner: '100vw',
    gallery: '(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw',
    default: '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  };

  return sizes[breakpoint] || sizes.default;
}
