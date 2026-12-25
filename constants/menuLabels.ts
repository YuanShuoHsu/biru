// 法定標示要以中文顯示，其他語系附上中文原文
// https://www.fda.gov.tw/TC/newsContent.aspx?cid=3&id=26398
// https://www.mohw.gov.tw/cp-2704-24112-1.html
// https://www.mohw.gov.tw/dl-77733-4fa783c8-9a5a-4c54-a991-d10339576237.html
export const LEGAL_LABEL_LANGUAGE = "zh-TW";

export const LEGAL_LABEL_TEXT = {
  beef: "牛肉產地",
  caffeineMaxMg: "總咖啡因最高值",
  caloriesMaxKcal: "總熱量最高值",
  coffee: "咖啡原產地",
  geneticallyModified: "含基因改造",
  pork: "豬肉產地",
  sugarMaxG: "總糖量最高值",
  tea: "茶葉原產地",
} as const;

export const LEGAL_LABEL_UNIT = {
  caffeineMaxMg: "毫克",
  caloriesMaxKcal: "大卡",
  sugarMaxG: "公克",
} as const;

export const GRAMS_PER_SUGAR_CUBE = 5;
