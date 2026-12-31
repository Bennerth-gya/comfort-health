// The article page is a Client Component, so its caching is configured here.
export const revalidate = 1800;

// Cache each article page on first visit instead of rendering on every request.
export function generateStaticParams() {
  return [];
}

export default function HealthArticleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
