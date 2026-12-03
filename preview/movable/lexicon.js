/* DEMONSTRATION VOCABULARY — NOT a complete input method.
 * Hand-authored for this prototype (original work, no third-party dictionary data is copied):
 * ~480 common characters grouped by toneless Mandarin Pinyin syllable, ~90 words/phrases, and a
 * Simplified -> Traditional table for the characters used. Character/reading facts are not copyrightable;
 * the selection and arrangement here are released with the project. Real coverage needs a licensed
 * dictionary (e.g. Unihan / CC-CEDICT / libpinyin, see docs/MOVABLE_TYPE.md). The system IME is the full-coverage path.
 * Simplified and Traditional are NOT interchangeable: S2T is one-to-many (发 -> 發 | 髮) and T2S is many-to-one. */
(function (root) {
  'use strict';
  // syllable: simplified characters (most common first)
  const SYL = `a:啊|ai:爱哀|an:安岸暗|ba:八把爸吧|bai:白百|ban:半办班|bao:宝报抱|bei:北背备杯|ben:本|bi:笔比必|bian:边变遍|biao:表|bie:别|bin:宾|bing:冰兵病|bo:波播|bu:不步布|cai:才菜彩|can:参餐|cao:草|ceng:层|cha:茶查差|chang:长常场唱|chao:朝潮|che:车|chen:晨尘|cheng:城成诚|chi:吃迟尺|chu:出初处|chuan:传船穿|chun:春|ci:词次此|cong:从|cun:村存|da:大答|dai:带代|dan:但淡|dang:当|dao:到道岛|de:的得|deng:灯等|di:地第低|dian:点电店|diao:调|ding:定顶|dong:东冬动懂|du:读都度独|duan:短|dui:对|duo:多朵|en:恩|er:二儿耳|fa:发法|fan:饭翻凡|fang:方房放|fei:飞非|feng:风封峰|fu:福复父富|gai:改|gan:干感敢|gao:高告|ge:个歌格|gei:给|gen:根跟|gong:工公共|gu:古故谷孤|guan:关观官|guang:光广|gui:归贵|guo:国过果|hai:海还孩|han:汉寒|hao:好号|he:和河合何|hei:黑|hen:很|hong:红|hou:后候|hu:湖户护|hua:花话画华化|huan:欢|huang:黄|hui:回会灰|huo:火活货|ji:机几记极集吉|jia:家加假|jian:间见简建|jiang:江将讲|jiao:教叫角|jie:街节姐解界|jin:金今进近|jing:静京经精景|jiu:九久酒旧|ju:句举居|juan:卷|jue:觉决|kai:开|kan:看|kao:靠|ke:可客课刻|kong:空|kou:口|ku:苦哭|kuai:快|lai:来|lan:蓝兰|lang:浪朗|lao:老|le:了乐|lei:泪累类|li:里力立理礼离历丽|lian:连联脸|liang:两亮良|lin:林临|ling:零铃领|liu:六流留|long:龙|lou:楼|lu:路鹿陆|lv:旅律绿|luo:落洛|ma:吗妈马|mai:买卖|man:满慢|mang:忙|mao:毛猫|me:么|mei:没美每梅|men:们门|meng:梦盟|mi:米密|mian:面眠棉|ming:明名命|mo:墨莫默摸|mu:木母目暮|na:那拿|nai:奶|nan:南难男|ne:呢|neng:能|ni:你泥|nian:年念|niao:鸟|ning:宁|niu:牛|nong:农浓|nv:女|pa:怕|pai:排牌|pan:盘盼|pang:旁|pao:跑|pei:陪佩|peng:朋蓬|pi:皮批|pian:片篇|piao:飘漂|ping:平瓶凭|po:破|pu:普铺朴|qi:七起气其期奇旗齐|qian:千前钱浅|qiang:墙强|qiao:桥巧|qin:亲琴|qing:青清请轻情晴|qiu:秋球|qu:去取曲|quan:全泉|que:却缺确|ran:然染|ren:人认任|ri:日|rong:容荣|rou:柔肉|ru:如入|san:三散|se:色|sen:森|sha:沙|shan:山闪|shang:上商|shao:少烧|shen:深身神|sheng:生声圣胜|shi:是时十事诗石世市食师实始识|shou:手收首|shu:书树熟属数舒束|shuang:双霜|shui:水谁睡|shuo:说|si:四思丝死|song:松送宋|su:速素诉|sui:岁随|sun:孙|suo:所锁|ta:他她它塔|tai:太台态|tan:谈弹叹|tang:汤堂糖|tao:桃逃|te:特|teng:疼藤|ti:体题提|tian:天田甜填|tiao:条跳|ting:听停庭|tong:同通铜痛|tou:头投透|tu:图土吐|tuan:团|wai:外|wan:万晚完玩湾|wang:王往忘望网|wei:为位未味微围|wen:文问温闻|wo:我握|wu:五无物雾舞屋|xi:西喜希习洗息溪|xia:下夏虾|xian:先现线鲜闲县|xiang:想向乡香相象响|xiao:小笑校消晓|xie:写谢些鞋血|xin:心新信辛|xing:星行醒兴形|xiong:兄雄|xiu:休秀|xu:须许续虚|xuan:选悬|xue:学雪|xun:寻讯训|ya:呀鸭雅|yan:眼烟言颜严盐燕|yang:阳羊样养|yao:要药摇腰|ye:也夜叶页|yi:一以意衣艺易忆义异|yin:因音印引银阴|ying:应影英迎|yong:用永勇|you:有友又右油游由|yu:与鱼雨语玉愉遇宇羽|yuan:元原远园圆缘愿|yue:月越约阅|yun:云运韵|za:杂|zai:在再载|zan:赞|zang:脏|zao:早造糟|ze:则择|zen:怎|zeng:增曾|zha:炸|zhai:摘窄|zhan:站展战占|zhang:张章掌|zhao:找照招|zhe:这者着折|zhen:真针镇|zheng:正整争政|zhi:之只知纸直指至制治志|zhong:中种重钟终|zhou:周洲州舟|zhu:主住注竹祝助著|zhua:抓|zhuan:转专|zhuang:装庄|zhui:追|zhun:准|zhuo:桌|zi:字子自紫|zong:总宗|zou:走|zu:足族组|zui:最嘴|zun:尊|zuo:做作坐左昨`;

  // simplified: traditional form(s). First form is the default. Characters absent here are identical in both scripts.
  const S2T = `爱愛 办辦 报報 备備 笔筆 边邊 宾賓 层層 车車 尘塵 诚誠 传傳 迟遲 处處 词詞 从從 带帶 当當 灯燈 点點 电電 调調 东東 动動 读讀 对對 儿兒 发發髮 饭飯 飞飛 风風 复復複 干乾幹干 个個 给給 关關 观觀 广廣 归歸 贵貴 国國 过過 还還 汉漢 号號 后後后 户戶 护護 话話 画畫 华華 欢歡 黄黃 会會 货貨 机機 记記 极極 几幾 间間 见見 简簡 将將 讲講 觉覺 开開 课課 乐樂 泪淚 类類 里裡裏 礼禮 离離 历歷 丽麗 连連 联聯 脸臉 两兩 临臨 铃鈴 领領 龙龍 楼樓 陆陸 绿綠 马馬 吗嗎 妈媽 买買 卖賣 满滿 么麼 们們 门門 梦夢 面面麵 难難 鸟鳥 农農 浓濃 盘盤 铺鋪 飘飄 钱錢 浅淺 墙牆 强強 桥橋 亲親 轻輕 请請 却卻 确確 认認 荣榮 设設 谁誰 师師 实實 识識 时時 书書 数數 属屬 树樹 双雙 说說 丝絲 岁歲 孙孫 态態 谈談 弹彈 叹嘆 汤湯 体體 题題 条條 听聽 头頭 图圖 团團糰 万萬 湾灣 网網 为為 围圍 问問 闻聞 温溫 无無 雾霧 习習 鲜鮮 闲閒 县縣 乡鄉 响響 晓曉 兴興 须須 许許 续續 选選 学學 讯訊 训訓 严嚴 盐鹽 颜顏 样樣 养養 药藥 摇搖 页頁 义義 艺藝 忆憶 阴陰 银銀 应應 与與 鱼魚 语語 愿願 圆圓 缘緣 远遠 园園 阅閱 运運 韵韻 杂雜 载載 赞贊 脏髒 则則 择擇 战戰 张張 长長 这這 着著着 针針 镇鎮 争爭 纸紙 制製制 钟鐘鍾 种種 终終 转轉 专專 装裝 总總 组組 闪閃 烧燒 圣聖 胜勝 声聲 云雲云 只隻只 台臺檯台`;

  // [pinyin syllables joined by space, simplified, traditional]
  const WORDS = `ni hao|你好|你好;xie xie|谢谢|謝謝;zhong guo|中国|中國;han zi|汉字|漢字;huo zi|活字|活字;yin shua|印刷|印刷;zhong wen|中文|中文;shu fa|书法|書法;bi mo|笔墨|筆墨;zhi mo|纸墨|紙墨;mu tou|木头|木頭;chun tian|春天|春天;xia tian|夏天|夏天;qiu tian|秋天|秋天;dong tian|冬天|冬天;ming tian|明天|明天;jin tian|今天|今天;zuo tian|昨天|昨天;tian qi|天气|天氣;yue liang|月亮|月亮;tai yang|太阳|太陽;xing xing|星星|星星;peng you|朋友|朋友;xi huan|喜欢|喜歡;kuai le|快乐|快樂;ping an|平安|平安;wan an|晚安|晚安;zao an|早安|早安;shi jie|世界|世界;sheng huo|生活|生活;meng xiang|梦想|夢想;ming bai|明白|明白;xue xi|学习|學習;du shu|读书|讀書;xie zi|写字|寫字;wen zi|文字|文字;wen hua|文化|文化;li shi|历史|歷史;gu shi|故事|故事;shi hou|时候|時候;zhi dao|知道|知道;zi ji|自己|自己;wo men|我们|我們;ni men|你们|你們;ta men|他们|他們;shen me|什么|什麼;da jia|大家|大家;mei li|美丽|美麗;an jing|安静|安靜;wen rou|温柔|溫柔;tou fa|头发|頭髮;fa zhan|发展|發展;fa xian|发现|發現;tu shu|图书|圖書;shan shui|山水|山水;feng jing|风景|風景;hua duo|花朵|花朵;deng guang|灯光|燈光;wan shang|晚上|晚上;zao shang|早上|早上;shi guang|时光|時光;yong yuan|永远|永遠;xi wang|希望|希望;hui yi|回忆|回憶;gan dong|感动|感動;xin qing|心情|心情;kai xin|开心|開心;chun feng|春风|春風;qiu yu|秋雨|秋雨;ming yue|明月|明月;hai yang|海洋|海洋;shang hai|上海|上海;bei jing|北京|北京;nan jing|南京|南京;xi an|西安|西安;tian an men|天安门|天安門;yi er san|一二三|一二三;san shi|三十|三十;shi yi|十一|十一;yi qi|一起|一起;zhen de|真的|真的;hao de|好的|好的;mei you|没有|沒有;ke yi|可以|可以;xian zai|现在|現在;wei shen me|为什么|為什麼;xiang nian|想念|想念;ai ni|爱你|愛你;xin nian kuai le|新年快乐|新年快樂`;

  const PUNCT_H = { s: '，。、！？：；“”‘’（）《》…—', t: '，。、！？：；「」『』（）《》…—' };
  const PUNCT_V = { s: '︐︒︑︕︖︓︔﹁﹂﹃﹄︵︶︽︾︙︱', t: '︐︒︑︕︖︓︔﹁﹂﹃﹄︵︶︽︾︙︱' };   // vertical presentation forms (U+FE10..FE19, U+FE31..FE44)

  const syllables = {};              // syl -> [chars]
  SYL.split('|').forEach((e) => { const i = e.indexOf(':'); syllables[e.slice(0, i)] = Array.from(e.slice(i + 1)); });
  const s2t = {};                    // s -> [t...]
  S2T.split(' ').forEach((e) => { const [s, ...t] = Array.from(e); s2t[s] = t; });
  const t2s = {};                    // t -> s (many-to-one)
  Object.keys(s2t).forEach((s) => s2t[s].forEach((t) => { if (!(t in t2s)) t2s[t] = s; }));
  const words = WORDS.split(';').map((w) => { const [p, s, t] = w.split('|'); return { key: p, syl: p.split(' '), s, t }; });

  const api = { syllables, s2t, t2s, words, PUNCT_H, PUNCT_V,
    META: { kind: 'demonstration', complete: false, chars: Object.values(syllables).reduce((n, a) => n + a.length, 0), words: words.length,
      licence: 'Original work for this project; no third-party dictionary data.' } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MTLexicon = api;
})(typeof window !== 'undefined' ? window : globalThis);
