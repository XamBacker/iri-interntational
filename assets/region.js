(() => {
  const lang = new URL(location.href).searchParams.get('lang') === 'en' ? 'en' : 'ru';
  const profile = document.getElementById('region-' + lang);
  const {title, description} = profile.dataset;
  document.documentElement.lang = lang;
  document.title = title;
  document.querySelector('meta[name="description"]').content = description;
  document.querySelector('meta[property="og:title"]').content = title;
  document.querySelector('meta[property="og:description"]').content = description;
  document.querySelector('meta[property="og:locale"]').content = lang === 'ru' ? 'ru_RU' : 'en_US';
  document.getElementById('app').replaceChildren(profile.content.cloneNode(true));
})();
