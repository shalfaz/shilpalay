import { notFound } from 'next/navigation';
import ProductDetailClient from './ProductDetailClient';
import { getProductBySlugOrId } from '@/lib/productData';

export default async function ProductDetailPage({ params }) {
  const { slug } = await params;
  const product = await getProductBySlugOrId(slug);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient key={product._id} product={product} />;
}
