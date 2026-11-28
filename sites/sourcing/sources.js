// Sources interrogées. {q} = recherche encodée, {q-} = recherche avec tirets (AliExpress, Europages…).
// Quand le site le permet, l'URL demande déjà un tri par prix croissant.
window.SOURCES = [
  // Comparateurs : un seul clic couvre des centaines de marchands.
  { id: 'gshop', nom: 'Google Shopping', groupe: 'comparateurs', url: 'https://www.google.com/search?tbm=shop&tbs=p_ord:p&q={q}', tri: true },
  { id: 'idealo', nom: 'idealo', groupe: 'comparateurs', url: 'https://www.idealo.fr/prechcat.html?q={q}&sortKey=minPrice', tri: true },
  { id: 'denicheur', nom: 'LeDénicheur', groupe: 'comparateurs', url: 'https://ledenicheur.fr/search?search={q}' },
  { id: 'kelkoo', nom: 'Kelkoo', groupe: 'comparateurs', url: 'https://www.kelkoo.fr/recherche?query={q}' },

  // Marchands neufs.
  { id: 'amazon', nom: 'Amazon', groupe: 'neuf', url: 'https://www.amazon.fr/s?k={q}&s=price-asc-rank', tri: true, cats: ['tech', 'maison', 'mode', 'auto', 'pro'] },
  { id: 'cdiscount', nom: 'Cdiscount', groupe: 'neuf', url: 'https://www.cdiscount.com/search/10/{q}.html', cats: ['tech', 'maison', 'auto'] },
  { id: 'fnac', nom: 'Fnac', groupe: 'neuf', url: 'https://www.fnac.com/SearchResult/ResultList.aspx?Search={q}&SFilt=1!206', cats: ['tech'] },
  { id: 'darty', nom: 'Darty', groupe: 'neuf', url: 'https://www.darty.com/nav/recherche?text={q}', cats: ['tech', 'maison'] },
  { id: 'boulanger', nom: 'Boulanger', groupe: 'neuf', url: 'https://www.boulanger.com/resultats?tr={q}', cats: ['tech', 'maison'] },
  { id: 'rakuten', nom: 'Rakuten', groupe: 'neuf', url: 'https://fr.shopping.rakuten.com/search/{q}', cats: ['tech', 'maison', 'mode'] },
  { id: 'leroymerlin', nom: 'Leroy Merlin', groupe: 'neuf', url: 'https://www.leroymerlin.fr/resultats/?q={q}', cats: ['maison', 'pro'] },
  { id: 'manomano', nom: 'ManoMano', groupe: 'neuf', url: 'https://www.manomano.fr/recherche/{q}', cats: ['maison', 'pro', 'auto'] },
  { id: 'decathlon', nom: 'Decathlon', groupe: 'neuf', url: 'https://www.decathlon.fr/search?Ntt={q}', cats: ['mode', 'sport'] },
  { id: 'zalando', nom: 'Zalando', groupe: 'neuf', url: 'https://www.zalando.fr/catalogue/?q={q}&order=price&dir=asc', tri: true, cats: ['mode'] },
  { id: 'oscaro', nom: 'Oscaro', groupe: 'neuf', url: 'https://www.oscaro.com/fr/search?q={q}', cats: ['auto'] },
  { id: 'temu', nom: 'Temu', groupe: 'neuf', url: 'https://www.temu.com/search_result.html?search_key={q}', cats: ['maison', 'mode', 'tech'] },

  // Occasion et reconditionné.
  { id: 'leboncoin', nom: 'Leboncoin', groupe: 'occasion', url: 'https://www.leboncoin.fr/recherche?text={q}&sort=price&order=asc', tri: true },
  { id: 'ebay', nom: 'eBay', groupe: 'occasion', url: 'https://www.ebay.fr/sch/i.html?_nkw={q}&_sop=15', tri: true },
  { id: 'backmarket', nom: 'Back Market', groupe: 'occasion', url: 'https://www.backmarket.fr/fr-fr/search?q={q}', cats: ['tech'] },
  { id: 'vinted', nom: 'Vinted', groupe: 'occasion', url: 'https://www.vinted.fr/catalog?search_text={q}&order=price_low_to_high', tri: true, cats: ['mode', 'maison'] },
  { id: 'fbmarket', nom: 'Marketplace Facebook', groupe: 'occasion', url: 'https://www.facebook.com/marketplace/search/?query={q}&sortBy=price_ascend', tri: true },

  // Grossistes, fabricants, import : pour acheter en volume.
  { id: 'alibaba', nom: 'Alibaba', groupe: 'grossistes', url: 'https://www.alibaba.com/trade/search?SearchText={q}' },
  { id: 'aliexpress', nom: 'AliExpress', groupe: 'grossistes', url: 'https://fr.aliexpress.com/w/wholesale-{q-}.html?SortType=price_asc', tri: true },
  { id: 'madeinchina', nom: 'Made-in-China', groupe: 'grossistes', url: 'https://www.made-in-china.com/multi-search/{q}/F1/1.html' },
  { id: 'dhgate', nom: 'DHgate', groupe: 'grossistes', url: 'https://www.dhgate.com/wholesale/search.do?searchkey={q}' },
  { id: 'globalsources', nom: 'Global Sources', groupe: 'grossistes', url: 'https://www.globalsources.com/searchList/products?query={q}' },
  { id: 'ankorstore', nom: 'Ankorstore', groupe: 'grossistes', url: 'https://www.ankorstore.com/search?q={q}' },
  { id: 'europages', nom: 'Europages', groupe: 'grossistes', url: 'https://www.europages.fr/entreprises/{q-}.html' },
];

window.GROUPES = {
  comparateurs: { titre: 'Comparateurs', aide: 'Des centaines de marchands d’un coup' },
  neuf: { titre: 'Marchands neufs', aide: 'Grandes enseignes et marketplaces' },
  occasion: { titre: 'Occasion & reconditionné', aide: 'Souvent 30 à 60 % moins cher' },
  grossistes: { titre: 'Grossistes & fabricants', aide: 'Achat en volume, import, B2B' },
};

window.urlSource = function urlSource(source, recherche) {
  const q = encodeURIComponent(recherche.trim());
  const tirets = encodeURIComponent(recherche.trim().toLowerCase().replace(/\s+/g, '-'));
  return source.url.replace('{q-}', tirets).replace('{q}', q);
};
