/* Beginner iʿrāb: keeps what the word is, its case and its sign; drops the advanced layer
   (taʿalluq, clause positions, maṣdar muʾawwal, positional iʿrāb, reasons, alternative views). */
(function () {
  const HR = '[\\u064B-\\u0652\\u0670\\u0640]*';
  // build a regex source that matches an Arabic phrase with or without ḥarakāt
  const P = s => [...s].map(c => /[؀-ۿ]/.test(c) ? c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + HR : (c === ' ' ? '\\s+' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('');

  const RULES = [
    // whole trailing clauses about attachment, clause position, maṣdar muʾawwal, the omitted predicate, etc.
    new RegExp('(?:،\\s*|\\.\\s*|^)(?:' + P('و') + ')?(?:' + [
      'الجار والمجرور', 'الجملة', 'جملة', 'المصدر المؤوَّل', 'المصدر المؤول', 'وجملة', 'والخبر محذوف'
    ].map(P).join('|') + ')[^.]*\\.?', 'g'),
    // "the implied wording is …" up to the next comma only
    new RegExp('،?\\s*' + P('والتقدير') + ':?[^،.]*', 'g'),
    // "attached to …" inside a sentence
    new RegExp('،?\\s*' + P('متعلّق') + '\\S*\\s+' + P('بـ') + '?[^،.]*', 'g'),
    new RegExp('،?\\s*' + P('متعلق') + '\\S*\\s+' + P('ب') + '[^،.]*', 'g'),
    // reasons
    new RegExp('\\s*' + P('لتجرُّده من الناصب والجازم') + '،?', 'g'),
    new RegExp('\\s*' + P('لتجرده من الناصب والجازم') + '،?', 'g'),
    new RegExp('،?\\s*' + P('منع من ظهورها') + '[^،.]*', 'g'),
    new RegExp('،?\\s*' + P('وحرك') + '[^،.]*' + P('لالتقاء الساكنين') + '،?', 'g'),
    new RegExp('،?\\s*' + P('والنون عوض عن التنوين في الاسم المفرد'), 'g'),
    new RegExp('،?\\s*' + P('والنون عوض عن التنوين'), 'g'),
    new RegExp('،?\\s*' + P('والنون لشبه الجمع'), 'g'),
    // positional (maḥallī) layer and "and in the position of …" additions
    new RegExp('،?\\s*(?:' + P('مرفوع') + '|' + P('منصوب') + ')\\s+' + P('محلا') + '[^،.]*', 'g'),
    new RegExp('،?\\s*' + P('وفي محل رفع مبتدأ') + '[^،.]*', 'g'),
    new RegExp('،?\\s*' + P('وخبره جملة الشرط وجوابه'), 'g'),
    new RegExp('،?\\s*' + P('سد مسد') + '[^،.]*', 'g'),
    // the ta'ala formula's parenthetical-clause tail
    new RegExp('،?\\s*' + P('يعود على') + '\\s+[^،.]*', 'g')
  ];
  // long parenthetical asides (notes, alternative views); short ones like (هو) or (إنّ) stay
  const PAREN = /\s*\((?:[^()]|\([^()]*\)){14,}\)/g;

  window.beginnerIrab = function (t) {
    let s = t;
    s = s.replace(PAREN, '');
    RULES.forEach(r => { s = s.replace(r, m => (/^\./.test(m) ? '.' : '')); });
    // tidy punctuation left behind
    s = s.replace(/\s+([.،])/g, '$1').replace(/،\s*\./g, '.').replace(/\.\s*\./g, '.').replace(/،\s*،/g, '،')
         .replace(/،\s*$/, '.').replace(/\s{2,}/g, ' ').trim();
    if (s && !/\.$/.test(s)) s += '.';
    return s;
  };
})();
