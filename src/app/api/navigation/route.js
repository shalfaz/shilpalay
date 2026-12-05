import { NextResponse } from 'next/server';
import { getNavigationTree } from '@/lib/storefrontData';

export async function GET() {
  try {
    const navigation = await getNavigationTree();

    return NextResponse.json(navigation, {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (error) {
    console.error('Navigation API Error:', error);
    return NextResponse.json([], { status: 200 });
  }
}
