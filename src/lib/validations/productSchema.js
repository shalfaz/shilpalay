import { z } from 'zod';

const optionalNumber = (min = 0, label = 'Value') =>
  z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return null;
      const num = typeof val === 'number' ? val : Number(val);
      return Number.isNaN(num) ? null : num;
    },
    z.number().min(min, `${label} must be ${min} or greater`).nullable().optional()
  );

const numberWithDefault = (defaultVal = 0, min = 0, label = 'Value') =>
  z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return defaultVal;
      const num = typeof val === 'number' ? val : Number(val);
      return Number.isNaN(num) ? defaultVal : num;
    },
    z.number().min(min, `${label} must be ${min} or greater`)
  );

export const variationSchema = z.object({
  color: z.string().min(1, 'Variation color is required'),
  colorCode: z.string().optional(),
  size: z.string().min(1, 'Variation size is required'),
  material: z.string().optional(),
  stock: numberWithDefault(0, 0, 'Variation stock'),
  priceOverride: optionalNumber(0, 'Price override'),
  sku: z.string().min(1, 'Variation SKU is required'),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(200, 'Name too long'),
  slug: z.string().optional(),
  sku: z.string().trim().min(1, 'SKU is required').max(50, 'SKU too long'),
  category: z.string().min(1, 'Main category is required'),
  subCategory: z.string().optional().nullable(),
  childCategory: z.string().optional().nullable(),
  collection: z.string().optional(),
  brand: z.string().optional(),
  price: z.object({
    regularPrice: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) return undefined;
        const num = typeof val === 'number' ? val : Number(val);
        return Number.isNaN(num) ? undefined : num;
      },
      z
        .number({ required_error: 'Regular price is required', invalid_type_error: 'Regular price must be a valid number' })
        .positive('Regular price must be greater than 0')
    ),
    salePrice: optionalNumber(0, 'Sale price'),
    discountType: z.enum(['flat', 'percent']).optional(),
  }),
  variations: z.array(variationSchema).optional(),
  inventory: z.object({
    totalStock: numberWithDefault(0, 0, 'Total stock').optional(),
    lowStockAlert: numberWithDefault(10, 0, 'Low stock alert').optional(),
    availability: z.enum(['in_stock', 'out_of_stock', 'preorder']).optional(),
  }).optional(),
  images: z.object({
    thumbnail: z.string().trim().min(1, 'Thumbnail image is required'),
    gallery: z.array(z.string()).optional(),
    video: z.string().optional(),
  }),
  description: z.object({
    shortDescription: z.string().optional(),
    fullDescription: z.string().optional(),
    fabric: z.string().optional(),
    workType: z.string().optional(),
    fit: z.string().optional(),
    washCare: z.string().optional(),
    origin: z.string().optional(),
  }).optional(),
  shipping: z.object({
    weight: numberWithDefault(0, 0, 'Weight').optional(),
    shippingClass: z.string().optional(),
    estimatedDelivery: numberWithDefault(7, 1, 'Estimated delivery').optional(),
  }).optional(),
  seo: z.object({
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    keywords: z.array(z.string()).optional(),
  }).optional(),
  tags: z.array(z.enum(['Eid', 'New', 'Limited Edition', 'Sale', 'Featured'])).optional(),
  flags: z.object({
    featured: z.boolean().optional(),
    showOnHomepage: z.boolean().optional(),
    trending: z.boolean().optional(),
    recommended: z.boolean().optional(),
    whatsNew: z.boolean().optional(),
  }).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
});
