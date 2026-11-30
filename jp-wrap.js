/* 日本語を言葉の切れ目で改行し、1〜2文字だけが次の行に残らないようにする */
(function () {
  if (!window.Intl || !Intl.Segmenter) return;
  var seg = new Intl.Segmenter('ja', { granularity: 'word' });
  var JP = /[぀-ヿ㐀-鿿]/;
  var NO_START = /^[。、，．,.）」』】〉》！？!?)\]・／\/：:；;ー〜～…‥％%ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ々ゝゞ♪→↗円]/;
  var OPEN_END = /[（「『【〈《(\[“‘¥￥]$/;
  var BREAK_AFTER = /[。、，！？!?」』】）)・／｜：\s]$/;
  var SENTENCE_END = /[。、！？!?｜\s]$/;
  var HIRA = /^[ぁ-ゖ]+$/;
  var ATTACH = /^(は|が|を|に|へ|と|で|の|も|や|か|ね|よ|な|から|まで|より|だけ|ほど|など|です|ます|ました|ません|でした|でしょう|ください|して|した|する|します|しています|され|される|させ|でき|できる|できます|なく|ない|たい|たら|れば|ので|のに|けど|けれど|ても|ている|ていく|ています|ていた|てい|いる|います|ある|あり|あります|なる|なり|なります|という|として|について|ながら|ため|こと|もの|とき|よう|ように|ような|みたい|そう|らしい|だ|だっ|た|て|ば|し|う|ん|っ|れ|る|い|く|き|け|せ|ら|り|さ)$/;

  function canBreak(cur, next) {
    if (NO_START.test(next) || OPEN_END.test(cur)) return false;
    if (/^\s/.test(next) || BREAK_AFTER.test(cur)) return true;
    if (/^[（「『【〈《(\[“‘]/.test(next)) return true;
    if (/[0-9０-９,，.]$/.test(cur) && /^[0-9０-９A-Za-z件名回円日月年時分秒歳人つ個枚本冊杯台社店件組週割倍点位度階番号〜~%％]/.test(next)) return false;
    if (/[A-Za-z]$/.test(cur) && /^[A-Za-z0-9]/.test(next)) return false;
    var tail = cur.slice(-1);
    if (/[ァ-ヶー]$/.test(cur) && /^[ァ-ヶー]/.test(next)) return cur.length >= 3 && next.length >= 3;
    if (HIRA.test(next)) {
      if (cur.length >= 2 && next.length >= 3 && !ATTACH.test(next) && /[はがをにでと]$/.test(cur)) return true;
      return cur.length >= 5 && next.length >= 2 && !ATTACH.test(next) && /[ぁ-ゖ]/.test(tail);
    }
    if (/(^|[^ぁ-ゖ])[おご]$/.test(cur)) return false;
    if (/[ぁ-ゖ]/.test(tail)) return true;
    return cur.length >= 2 && next.length >= 2;
  }

  function visible(s) { return s.replace(/[\s。、！？!?」』】）)（「『【]/g, '').length; }

  function phrases(text) {
    var out = [], cur = '';
    Array.from(seg.segment(text), function (s) { return s.segment; }).forEach(function (part) {
      if (!cur) cur = part;
      else if (canBreak(cur, part)) { out.push(cur); cur = part; }
      else cur += part;
    });
    if (cur) out.push(cur);
    /* 1文字だけのかたまりは前につなげる */
    for (var i = 1; i < out.length; i++) {
      if (visible(out[i]) <= 1 && !SENTENCE_END.test(out[i - 1])) { out.splice(i - 1, 2, out[i - 1] + out[i]); i -= 1; }
    }
    /* 文の最後は4文字以上をひとまとまりにする */
    for (var j = out.length - 1; j > 0; j--) {
      var endsSentence = j === out.length - 1 || /[。！？!?]$/.test(out[j]);
      if (endsSentence && visible(out[j]) < 3 && !SENTENCE_END.test(out[j - 1]) && (out[j - 1] + out[j]).length <= 11) { out.splice(j - 1, 2, out[j - 1] + out[j]); }
    }
    return out;
  }

  var SKIP = 'script,style,svg,textarea,select,option,input,pre,code,noscript,title,[data-nowrapfix]';
  var done = new WeakSet();

  function fix(node) {
    if (done.has(node)) return;
    done.add(node);
    var v = node.nodeValue, p = node.parentElement;
    if (!p || v.length < 4 || !JP.test(v) || p.closest(SKIP)) return;
    var cs = getComputedStyle(p);
    if (cs.whiteSpace === 'nowrap' || cs.whiteSpace === 'pre' || cs.writingMode.indexOf('vertical') === 0) return;
    var joined = phrases(v).join('​');
    p.style.wordBreak = 'keep-all';
    p.style.overflowWrap = 'anywhere';
    p.style.lineBreak = 'strict';
    /* 「／日」のような単位は分けない */
    joined = joined.replace(/\u200b?／\u200b?(?=[^\s\u200b](?:$|[\s\u200b]))/g, '\u2060／\u2060');
    /* スマホで非表示になる改行の位置でも区切れるようにする */
    if (node.previousSibling && node.previousSibling.nodeName === 'BR') joined = '\u200b' + joined;
    if (joined !== v) node.nodeValue = joined;
  }

  function walk(root) {
    if (root.nodeType === 3) { fix(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(fix);
  }

  function start() {
    walk(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, walk); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
