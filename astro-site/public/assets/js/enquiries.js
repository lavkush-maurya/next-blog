// Retain campaign attribution only on links within this portfolio.
const campaign = new URLSearchParams(location.search);
const fields = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','gclid','gbraid','wbraid'];
for (const link of document.querySelectorAll('a[href]')) {
  const url = new URL(link.href);
  if (url.origin !== location.origin || link.getAttribute('href').startsWith('#')) continue;
  for (const field of fields) {
    if (campaign.has(field) && !url.searchParams.has(field)) url.searchParams.set(field,campaign.get(field));
  }
  if (url.href !== link.href) link.href = url.href;
}
// A mail app opening is contact intent. An installed tag manager can consume this locally queued event.
document.addEventListener('click', event => {
  if (!event.target.closest('a[href^="mailto:"]')) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({event:'contact_email_click', page_path:location.pathname});
});
