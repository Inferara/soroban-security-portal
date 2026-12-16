// See ide-view.html. What is reported is fixed here: never the visitor's real address, which could
// name a contract or a source file.
(function () {
  var IDE_PAGE = 'https://ide.stellarsecurityportal.com/';
  // The portal's own tag. To count the IDE in a property of its own, change it here.
  var tagId = (window.env && window.env.GA_ID) || '';
  if (!tagId || window.top === window) return; // Opened by itself, it is nobody's visit to the IDE.

  // Taller than any frame: on a page that fits, the tag reports a scroll to the end at once.
  document.documentElement.style.height = '100000px';

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  // Counting views needs analytics storage only.
  window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  window.gtag('js', new Date());
  window.gtag('config', tagId, {
    page_location: IDE_PAGE,
    page_title: document.title,
    page_referrer: '',
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(tagId);
  document.head.appendChild(script);
})();
