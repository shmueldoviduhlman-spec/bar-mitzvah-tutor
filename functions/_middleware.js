export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (
    context.request.method === 'GET' &&
    (url.hostname === 'tutorpilot.pages.dev' || url.hostname.endsWith('.tutorpilot.pages.dev'))
  ) {
    const isApi = url.pathname.startsWith('/api/');
    const isStaticAsset = /\.(js|css|png|jpg|jpeg|svg|ico|json|webp|woff2?|txt|xml|map)$/i.test(url.pathname);
    if (!isApi && !isStaticAsset) {
      return Response.redirect('https://tutorpilot.us' + url.pathname + url.search, 302);
    }
  }
  return context.next();
}
