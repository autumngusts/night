// 其他畫面檢查用：關掉幕間（新存檔第一次開今日就會播卷頭，和那些檢查無關）。幕間本身由 scenes_check.js、scenes_ui_check.js 檢查。
// 用法：await page.addInitScript(require("./no_scenes.js"));
"use strict";
module.exports = function () {
  Object.defineProperty(window, "PriTestYakushiScenes", {
    configurable: true,
    set: function (v) {
      v.take = function () { return { scene: null, gives: [], missed: 0 }; };
      Object.defineProperty(window, "PriTestYakushiScenes", { value: v, configurable: true, writable: true });
    }
  });
};
