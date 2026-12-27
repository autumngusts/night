// 少女藥師的獨語（yakushi）：圖鑑圖卡的內建小圖（2026-12-27）。
// 有 static_src/images/yakushi/herbs/<藥材 id>.webp 就用插圖（要求見 docs/yakushi_art_herbs.md）；沒有就用這裡的水墨小圖：形狀＋淡彩。
// 還沒驗過的只看得到剪影（css .ys-herb-dim）。
(function () {
  "use strict";
  var root = typeof window !== "undefined" ? window : globalThis;
  // 64×64。C＝淡彩（currentColor），墨線由 css 的 stroke 上色；d＝深色小點、s＝只有線
  function c(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'; }
  function e(x, y, rx, ry, a) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"' + (a ? ' transform="rotate(' + a + " " + x + " " + y + ')"' : "") + "/>"; }
  function p(d) { return '<path d="' + d + '"/>'; }
  function line(d) { return '<path class="s" d="' + d + '"/>'; }
  function petals(x, y, n, rx, ry, off) { var h = ""; for (var i = 0; i < n; i++) h += '<ellipse cx="' + x + '" cy="' + (y - off) + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + (360 / n * i) + " " + x + " " + y + ')"/>'; return h; }
  var STEM = line("M32 60C31 50 33 44 32 36") + p("M32 52C22 52 17 46 15 40C24 40 30 44 32 52Z") + p("M32 48C41 48 47 42 49 36C40 36 34 40 32 48Z");
  var SHAPE = {
    root: p("M27 14C36 10 42 16 40 26C38 38 35 48 31 58C27 48 22 38 22 27C22 20 23 16 27 14Z") + line("M31 13C30 8 33 6 35 4M24 28H31M33 36H38M27 44H32M23 34L15 40M38 38L47 45M29 52L22 58"),
    manroot: p("M27 12C36 9 40 16 38 24C46 28 46 34 41 36C43 44 47 50 49 58C42 54 37 48 33 42C29 49 23 55 16 58C20 50 23 43 24 36C18 33 19 27 25 24C22 18 23 14 27 12Z") + line("M31 11V4M28 7H34M28 22H35M27 31H37M41 34L52 38M23 34L12 36"),
    tuber: p("M14 36C14 22 24 16 34 17C46 18 52 27 50 38C48 49 38 54 29 52C19 51 14 45 14 36Z") + line("M29 21C31 24 35 24 37 21M20 32L24 31M40 34L45 33M26 44L31 45M22 51L18 57M34 53L35 60M43 49L48 55"),
    aconite: p("M30 12C42 14 45 26 40 37C37 46 33 52 30 58C25 50 18 40 18 29C18 18 22 11 30 12Z") + p("M41 32C49 31 53 37 50 43C47 48 43 50 41 54C38 48 36 42 38 36Z") + line("M30 12V5M24 26L30 27M27 38L33 38M20 38L12 42"),
    crooked: p("M23 10C32 9 34 17 32 24C30 31 39 33 41 41C43 49 38 56 32 60C32 52 30 47 24 42C17 36 18 28 20 22C21 17 19 12 23 10Z") + line("M24 10L22 4M23 26H29M31 41L37 40M19 32L11 34M41 46L50 48"),
    seeds: e(22, 24, 9, 12, -25) + e(42, 26, 9, 12, 20) + e(31, 45, 9, 12, 70) + line("M20 17L23 30M44 19L41 32M24 46L38 44"),
    beans: c(20, 26, 8) + c(38, 20, 8) + c(47, 36, 8) + c(30, 40, 8) + c(18, 48, 7) + c(43, 52, 7) + line("M17 24L20 22M35 18L38 16M44 34L47 32M27 38L30 36M40 50L43 48"),
    berries: e(22, 28, 6, 11, 25) + e(40, 24, 6, 11, -20) + e(32, 44, 6, 11, 80) + e(48, 42, 6, 10, 15) + line("M24 17L28 10M37 14L33 8M20 24L23 30M39 20L41 27"),
    flower: STEM + petals(32, 24, 6, 5, 9, 9) + '<circle class="d" cx="32" cy="24" r="4"/>',
    daisy: STEM + petals(32, 23, 12, 2.8, 8.5, 9.5) + '<circle class="d" cx="32" cy="23" r="5"/>',
    trumpet: line("M32 60C32 50 31 46 32 40") + p("M32 54C22 54 16 48 14 41C24 41 31 45 32 54Z") + p("M29 42C28 32 24 24 15 17C23 19 26 13 32 11C38 13 41 19 49 17C40 24 36 32 35 42Z") + line("M32 40V20M29 36L24 23M35 36L40 23"),
    vine: line("M12 58C24 50 20 38 32 34C44 30 40 16 52 8") + p("M22 46C14 46 10 40 10 34C18 35 22 39 22 46Z") + p("M42 27C50 30 55 26 57 20C49 18 43 21 42 27Z") + petals(27, 25, 5, 3.6, 7, 6) + petals(43, 43, 5, 3.6, 7, 6),
    threads: line("M20 14C26 28 24 42 18 56M28 10C31 26 32 42 28 58M36 11C34 28 38 42 38 58M45 15C40 28 44 42 49 54") + e(20, 14, 2.6, 5, -15) + e(28, 10, 2.6, 5, 0) + e(36, 11, 2.6, 5, 5) + e(45, 15, 2.6, 5, 20),
    leaf: line("M32 60V14") + p("M32 48C20 48 14 42 11 34C22 33 30 38 32 48Z") + p("M32 48C44 48 50 42 53 34C42 33 34 38 32 48Z") + p("M32 32C23 32 18 26 16 19C25 19 31 23 32 32Z") + p("M32 32C41 32 46 26 48 19C39 19 33 23 32 32Z") + p("M32 18C27 14 28 8 32 4C36 8 37 14 32 18Z"),
    umbel: line("M32 60V32L14 18M32 32L23 13M32 32V11M32 32L41 13M32 32L50 18") + c(14, 16, 5) + c(23, 11, 5) + c(32, 9, 5) + c(41, 11, 5) + c(50, 16, 5) + p("M32 54C23 55 17 50 14 44C24 43 30 47 32 54Z"),
    stalks: line("M20 58L24 8M32 60V6M44 58L40 8M18 40H25M29 44H35M39 40H46M21 24H26M29 26H35M38 24H43") + p("M18 58L22 8H26L23 58Z") + p("M30 60V6H34V60Z") + p("M41 58L38 8H42L46 58Z"),
    bark: p("M15 14C22 8 42 8 49 14V50C42 56 22 56 15 50Z") + line("M15 14C22 20 42 20 49 14M22 24V50M30 24V54M38 24V46M44 22V50"),
    wood: p("M10 34L38 14L54 22L52 38L26 56L11 48Z") + line("M10 34L26 41L54 22M26 41V56M17 34C27 34 36 28 42 20M30 44L48 32M31 50L48 38"),
    crystal: p("M32 6L46 22L42 54L24 58L16 26Z") + line("M32 6L30 28L16 26M30 28L46 22M30 28L32 56") + p("M46 38L56 44L52 58L42 54Z"),
    powder: p("M7 50C17 46 23 26 32 24C41 26 47 46 57 50C46 57 18 57 7 50Z") + line("M20 47L23 46M29 36L31 34M36 44L40 45M28 50L32 51") + c(16, 38, 1.4) + c(48, 36, 1.4) + c(40, 24, 1.2),
    ball: c(24, 38, 13) + c(44, 28, 8) + c(46, 48, 6) + line("M18 32C20 29 23 28 26 28M40 25C41 23 43 22 45 22"),
    block: p("M10 26L34 14L55 24V42L31 56L10 44Z") + line("M10 26L31 36L55 24M31 36V56M18 40L24 43M38 42L46 37"),
    beetle: e(32, 38, 12, 18) + c(32, 16, 6) + line("M32 21V56M21 32H43M21 42H43M20 28L10 22M44 28L54 22M20 40H8M44 40H56M22 50L13 58M42 50L51 58M29 11L24 5M35 11L40 5"),
    centipede: line("M18 10L10 6M24 14L16 18M28 21L19 26M31 29L21 34M34 37L25 43M38 45L30 52M25 9L30 3M31 15L38 10M35 23L43 18M38 31L47 27M42 39L51 36M46 47L55 46") + p("M18 8C28 6 33 18 36 28C39 38 44 46 50 56C40 54 33 44 30 34C27 24 24 18 16 14Z"),
    scorpion: e(28, 36, 9, 13) + line("M33 47C44 54 54 44 49 32C47 27 42 26 39 28M20 32L9 28M20 38H8M21 44L11 50M36 32L42 37M21 25L13 16M34 25L38 14") + e(11, 13, 4, 6, -30) + e(39, 11, 4, 6, 20),
    snake: line("M32 32C38 32 38 40 31 40C21 40 21 25 33 24C48 23 49 48 31 48C10 48 11 15 34 15C50 15 57 25 56 38") + p("M27 28L36 27L38 35L30 36Z") + line("M18 22L23 26M14 36H20M22 46L25 41M44 21L41 26"),
    shell: p("M32 8C48 10 54 24 52 38C50 50 42 57 32 57C22 57 14 50 12 38C10 24 16 10 32 8Z") + line("M32 8V57M12 32H52M18 18L26 26M46 18L38 26M18 48L26 40M46 48L38 40M26 26H38V40H26Z"),
    cicada: p("M32 10C40 10 42 18 41 26C42 40 38 52 32 58C26 52 22 40 23 26C22 18 24 10 32 10Z") + line("M32 16V36M25 36H39M26 42H38M28 48H36M23 24L12 18M41 24L52 18M23 32L11 36M41 32L53 36M25 40L16 50M39 40L48 50"),
    worm: p("M12 40C10 30 18 26 26 28C36 31 42 22 50 22C57 23 56 32 50 34C42 37 36 46 26 46C18 47 13 46 12 40Z") + line("M20 28L21 46M28 29L30 45M36 28L39 41M43 24L47 35"),
    fish: p("M8 34C10 16 34 10 46 26L57 18V46L46 40C34 56 10 52 8 34Z") + line("M14 40C22 44 32 44 40 40M30 14L33 8M22 16L23 10M20 50L18 56") + '<circle class="d" cx="18" cy="30" r="2.5"/>',
    antler: p("M28 60C28 46 24 38 14 30C9 25 9 14 13 9C17 15 18 22 25 26C24 17 27 10 31 6C35 13 33 24 34 32C40 28 42 22 48 18C53 23 49 34 40 40C36 44 36 52 37 60Z") + line("M31 54L33 40M19 27L15 18M43 30L46 24"),
    gall: p("M29 10H35V22C46 28 49 40 45 49C41 58 23 58 19 49C15 40 18 28 29 22Z") + line("M27 14H37M24 36C23 42 24 47 28 50"),
    mushroom: p("M8 30C10 14 54 14 56 30C46 36 18 36 8 30Z") + p("M29 34H36C35 44 38 52 36 59H28C30 50 28 42 29 34Z") + line("M14 27C24 23 40 23 50 27M20 22C27 19 37 19 44 22"),
    caterpillar: line("M42 26C46 18 45 12 50 5") + p("M10 46C10 38 18 38 24 36C32 33 36 25 43 25C50 27 48 36 42 39C34 43 28 52 18 53C12 53 10 50 10 46Z") + p("M48 3L54 5L49 17L45 15Z") + line("M18 39L22 51M26 35L31 47M34 30L40 40"),
    jar: p("M18 22H46C53 34 52 50 44 57H20C12 50 11 34 18 22Z") + p("M22 12H42V20H22Z") + line("M15 38C24 42 40 34 49 38"),
    pod: p("M32 14C47 14 51 28 46 40C42 50 36 52 32 52C28 52 22 50 18 40C13 28 17 14 32 14Z") + p("M20 14L26 8L32 11L38 8L44 14L32 18Z") + line("M32 52V61M24 22C21 32 24 42 29 50M40 22C43 32 40 42 35 50"),
    peppers: line("M32 60C32 44 30 30 32 12M32 38L17 28M32 32L47 22M32 48L48 42") + c(32, 11, 6) + c(16, 27, 6) + c(48, 21, 6) + c(49, 42, 6) + line("M32 6V11M13 25L17 28M46 18L50 22M46 40L51 43"),
    clove: p("M29 26H35L33 60H31Z") + p("M22 16L29 22H35L42 16L38 28H26Z") + c(32, 14, 7) + line("M27 12C30 10 34 10 37 12"),
    corm: p("M12 36C12 25 19 18 27 17C29 22 35 22 37 17C45 18 52 25 52 36C52 48 43 55 32 55C21 55 12 48 12 36Z") + line("M27 17C26 12 28 9 30 6M37 17C38 13 36 10 35 8M22 24L19 18M42 24L46 19") + '<ellipse class="d" cx="32" cy="20" rx="4.5" ry="2.2"/>',
    egg: c(32, 34, 20) + line("M20 28C24 20 32 17 38 19M18 40C26 46 38 46 46 40"),
    chain: e(20, 16, 8, 7, 20) + e(29, 28, 8, 7, 30) + e(36, 40, 8, 7, 25) + e(44, 52, 7, 6, 20) + line("M13 20L7 26M22 32L13 38M29 45L20 52M44 34L53 32M36 22L46 18")
  };
  // 藥材 id: [形狀, 淡彩]
  var ART = {
    gouwen: ["vine", "#d9a92c"], chuanwu: ["aconite", "#6b5546"], caowu: ["crooked", "#584a40"], fuzi: ["aconite", "#8a6a4c"], tianxiong: ["root", "#5f4c40"],
    mantuoluo: ["trumpet", "#cfc9d8"], langdang: ["trumpet", "#c5bd6a"], jiazhutao: ["flower", "#d98597"], duqin: ["umbel", "#b9c4ac"], shanglu: ["manroot", "#cdb58a"],
    lilu: ["leaf", "#6f7d4f"], maqianzi: ["beans", "#a39b85"], leigongteng: ["vine", "#b0694a"], badou: ["seeds", "#9a8159"], banxia: ["corm", "#d8ccb0"],
    tiannanxing: ["tuber", "#cbb893"], yangzhizhu: ["flower", "#e0b83c"], xiangsizi: ["beans", "#c43a2e"], bimazi: ["seeds", "#8b6b57"], yingsuke: ["pod", "#bfa26a"],
    gansui: ["chain", "#d2bf94"], yuanhua: ["flower", "#9a83b8"],
    pishuang: ["powder", "#e4e2dc"], xionghuang: ["crystal", "#d9792b"], zhusha: ["crystal", "#b8322a"], shuiyin: ["ball", "#aeb6bd"], qiandan: ["powder", "#dc6a35"],
    qianfen: ["powder", "#d5d5d8"], qingfen: ["powder", "#eef0f2"], danfan: ["crystal", "#3f7fb8"], mingfan: ["crystal", "#d5dcdc"], pengsha: ["block", "#dbe0dc"],
    mangxiao: ["crystal", "#c9d6de"], shigao: ["block", "#d9d3c6"],
    banmao: ["beetle", "#a9812f"], chansu: ["block", "#6d4a33"], wugong: ["centipede", "#9c3f2c"], quanxie: ["scorpion", "#9a7b45"], hetun: ["fish", "#9aa89e"],
    shexiang: ["egg", "#6e5039"], niuhuang: ["egg", "#d29a38"], shuizhi: ["worm", "#4d4a3e"], qishe: ["snake", "#8b7f66"], zhenzhu: ["ball", "#e6e0dc"],
    guijia: ["shell", "#a58a58"], jiangcan: ["worm", "#ddd8ca"], chantui: ["cicada", "#d2ad6a"], xiongdan: ["gall", "#6f7434"],
    renshen: ["manroot", "#dcbf84"], dangshen: ["root", "#d3b688"], huangqi: ["root", "#dbc689"], danggui: ["manroot", "#b98d57"], shudihuang: ["block", "#3f3631"],
    gouqizi: ["berries", "#c8402f"], lurong: ["antler", "#a87c56"], ejiao: ["block", "#a5642a"], baizhu: ["tuber", "#b9a47e"], fuling: ["tuber", "#8d7a68"],
    shanyao: ["root", "#e3d9c2"], dazao: ["berries", "#93372c"], heshouwu: ["tuber", "#96533c"], dongchongxiacao: ["caterpillar", "#c39a48"], rougui: ["bark", "#9c5a34"],
    duzhong: ["bark", "#7d6a72"], suanzaoren: ["seeds", "#86404a"], lingzhi: ["mushroom", "#8f3f2a"],
    gancao: ["root", "#c9983e"], jinyinhua: ["vine", "#ead78e"], huanglian: ["chain", "#c99a22"], huangqin: ["root", "#c4a83e"], lvdou: ["beans", "#6f9450"],
    fangfeng: ["root", "#a98f68"], shengjiang: ["tuber", "#d9b45c"], banlangen: ["root", "#8b98a0"], lianqiao: ["pod", "#b18a45"], juhua: ["daisy", "#dfae2f"],
    gegen: ["block", "#dfd3b7"], chaihu: ["root", "#6a5a48"], dahuang: ["tuber", "#b9772e"], pugongying: ["daisy", "#e6c12e"], yuxingcao: ["leaf", "#6e8f63"],
    jiegeng: ["flower", "#7b80b8"], mahuang: ["stalks", "#8fa35c"], baimaogen: ["stalks", "#dcd6be"],
    honghua: ["daisy", "#d8542c"], fanhonghua: ["threads", "#b52b25"], yanzhi: ["jar", "#c23b48"], baizhi: ["root", "#c9bda6"], huajiao: ["peppers", "#a5402f"],
    kuxingren: ["seeds", "#a9713f"], tianxingren: ["seeds", "#cb9b67"], bohe: ["leaf", "#5f9b78"], chenxiang: ["wood", "#5d4536"], tanxiang: ["wood", "#c7a068"],
    dingxiang: ["clove", "#8a4a35"], molihua: ["flower", "#e8e6da"], taoren: ["seeds", "#94593b"], aiye: ["leaf", "#87977f"], fengmi: ["jar", "#d99a28"], qincai: ["umbel", "#86a860"]
  };
  function svg(id) {
    var a = Object.prototype.hasOwnProperty.call(ART, id) ? ART[id] : ["leaf", "#87977f"];
    return '<svg class="ys-herb-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" style="color:' + a[1] + '">' + SHAPE[a[0]] + "</svg>";
  }
  var api = { svg: svg, ART: ART, SHAPE: SHAPE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PriTestYakushiHerbArt = api;
})();
