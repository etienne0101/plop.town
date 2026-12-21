// Keep the HTTP-only route separate so HTTPS still goes straight to static assets.
export default {
  fetch(request) {
    const url = new URL(request.url)
    if (url.protocol !== 'http:' || url.hostname !== 'plop.town') {
      return new Response(null, {status: 404})
    }
    url.protocol = 'https:'
    return Response.redirect(url, 308)
  }
}
