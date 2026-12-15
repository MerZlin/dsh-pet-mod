# 抚琴益州原版风格过程UI交付报告

> 2026-11-18，Asia/Shanghai；分支`feat/petcore-vpet-architecture`。基线为本轮开始的0.4.0本地源码快照`games/feiyu_sanguosha_noname/artifacts/fuqin-ui/before/`；游戏仍未被Git跟踪。本轮没有提交、推送、发布或使用子代理。
> 关联：[唯一计划](FEIYU-SANGUOSHA-PLAN-2026-11-17.md)、[规则报告](PR-REPORT-FEIYU-FUQIN-2026-11-18.md)、[版本切换报告](PR-REPORT-FEIYU-WORKSHOP-VERSIONS-2026-11-18.md)、[运行入口](../games/feiyu_sanguosha_noname/README.md)。此报告只覆盖本轮UI续作。

## 一、核心特性

抚琴过程页已改为原地图与纸卷布局：四张地图、原城池坐标、关卡预览、途中事件、悬挂奖励牌、行军商店、六槽武库、胜负结算。点击亮起城池先看预览，再确认挑战；关闭预览不写存档。原全将搜索、分页、神/群版本选择与征程规则继续使用。
布局使用HTML/CSS，基准尺寸1600×900，窗口变化时整体等比居中。使用原版地图和UI图像，未移植官方Laya播放器。武库保留当前全解锁配置，不复制官方账户和服务器解锁树。

参考：[官方公告](https://x.sanguosha.com/news/20260526_6256_4217.html)中4幅地图/关卡/事件/武库图（本机`artifacts/fuqin-ui/reference/official-1..4.png`），以及原客户端`FQYZ`布局数据。资源清单为[assets.json](../games/feiyu_sanguosha_noname/extensions/fuqin-yizhou/ui/assets.json)，详见[素材归属](../games/feiyu_sanguosha_noname/THIRD_PARTY_NOTICES.md)。

## 二、修改文件说明

命令：`python artifacts/fuqin-ui/report.py`，逐文件调用`git -c core.autocrlf=false diff --no-index --numstat <before> <current>`。新增文本与空文件比较；当前游戏不在Git索引中，不能把整个既有工程算作本轮新增。可重建运行包、下载缓存、截图和证据脚本均保留在忽略目录。没有删除本轮基线源码文件。

| 文件（相对独立游戏目录） | 类型 / 增删行 | 改了什么及原因 |
|---|---|---|
| `extensions/fuqin-yizhou/dashboard.js` | 修改；+157/−187 | 替换后台式卡片页为原地图、城池、纸卷预览、事件、悬挂奖励、商店、武库与结算；保留搜索/版本选择/存档事务，释放旧视图和ResizeObserver。 |
| `extensions/fuqin-yizhou/style.css` | 修改；+185/−4 | 按1600×900原布局统一缩放；使用原贴图、楷体和棕金配色，隔离上游transform过渡，调整武库卸下按钮、预览奖励标签和商店库存栏，避免遮挡。 |
| `extensions/fuqin-yizhou/ui-model.mjs` | 新增；+15/−0 | 只读投影原城池位置与当前可用关卡；处理同城再次开启、历史事件和相对年月，不改征程规则。 |
| `extensions/fuqin-yizhou/ui/assets.json` | 新增；+4518/−0 | 逐图记录来源、裁切、尺寸、字节数和SHA；固定来源清单摘要，便于核对原资源。 |
| `tools/import_fuqin_ui.py` | 新增；+111/−0 | 导入官方公开图集与独立PNG，恢复裁切偏移，只保留实际消费资源；固定清单SHA，清单变化时报错要求核查。 |
| `tools/assemble.mjs` | 修改；+9/−2 | 同步原UI目录并清理清单外的旧生成PNG；更新随包挑战、返回与原画使用说明。 |
| `tools/verify-yjcm.ps1` | 修改；+2/−2 | 加入fuqin-ui验证入口，沿用独立profile与串行窗口运行。 |
| `desktop/main.cjs` | 修改；+1/−1 | 将fuqin-ui选项分派给专用实机验证器。 |
| `desktop/local-protocol.ts` | 修改；+1/−1 | 验证profile的fuqin-ui入口直接进入抚琴模式，正常启动分支不变。 |
| `desktop/preload.cjs` | 修改；+1/−1 | 仅在fuqin-ui验证时扩大ResourceTiming缓冲，避免全将包启动挤掉UI资源证据。 |
| `desktop/verify-fuqin-ui.cjs` | 新增；+69/−0 | 真实窗口验证16画面、预览取消、奖励/购买/事件状态；等图片与CSS纹理解码和连续3幅稳定截图，测20次挂载/120个帧回调与进程数据。 |
| `desktop/verify-fuqin-flow.cjs` | 修改；+10/−6 | 自然征程验证适配先预览再挑战，检查真实img头像及新奖励/商店控件，继续覆盖29版本与15家族切换。 |
| `desktop/verify-fuqin.cjs` | 修改；+2/−0 | 原模式冒烟验证使用新预览确认流程，保持既有模式入口可测。 |
| `tests/fuqin-ui-model.test.mjs` | 新增；+21/−0 | 4项先红后绿回归覆盖原坐标、可用城池、同城后续关卡、历史事件和跨年。 |
| `README.md` | 修改；+9/−4 | 更新抚琴操作、原版资源使用、动画边界与实机报告入口。 |
| `THIRD_PARTY_NOTICES.md` | 修改；+8/−0 | 记录原UI资源来源、导入方法、权益归属和本机测试范围。 |
| `../../docs/INDEX.md` | 修改；+3/−1 | 登记本报告并将旧抚琴规则报告关联到UI续作，保留既有索引内容。 |
| `../../docs/FEIYU-SANGUOSHA-PLAN-2026-11-17.md` | 修改；+8/−0 | 记录用户要求的过程UI风格与保留语义，继续使用唯一产品计划。 |
| `../../docs/PR-REPORT-FEIYU-FUQIN-UI-2026-11-18.md` | 新增；+374/−0 | 汇总本轮逐文件统计、素材、性能、真实输入、截图和未覆盖边界。 |

新增PNG为261张、22,437,833字节，二进制numstat为`-/-`。下表逐图列字节数、尺寸和用途；每图的URL、SHA-256、图集裁切和偏移在上述素材清单中。132条来源包含原图集描述与纹理页，全部大图集留在忽略缓存；源码仅放实际使用贴图。

<details>
<summary>261张新增PNG逐文件说明</summary>

| 新增PNG（均在`extensions/fuqin-yizhou/ui/original/`） | 字节 | 尺寸 | 用途 / 原图名称 |
|---|---:|---|---|
| `BaGuaZhen_png.png` | 34,968 | 135×190 | 原奖励卡面 |
| `BaiYinShiZi_png.png` | 36,826 | 135×190 | 原奖励卡面 |
| `BingLiangCunDuan_png.png` | 35,187 | 135×190 | 原奖励卡面 |
| `CaoChuanJieJian_png.png` | 32,709 | 135×190 | 原奖励卡面 |
| `CiXiongShuangGuJian_png.png` | 33,936 | 135×190 | 原奖励卡面 |
| `DouZhuanXingYi_png.png` | 36,183 | 135×190 | 原奖励卡面 |
| `FangTianHuaJi_png.png` | 32,977 | 135×190 | 原奖励卡面 |
| `FeiJiangShenWei_png.png` | 33,286 | 135×190 | 原奖励卡面 |
| `FuMoJinGang_png.png` | 34,095 | 135×190 | 原奖励卡面 |
| `GuDingDao_png.png` | 31,463 | 135×190 | 原奖励卡面 |
| `GuanShiFu_png.png` | 31,895 | 135×190 | 原奖励卡面 |
| `GuoHeChaiQiao_png.png` | 34,488 | 135×190 | 原奖励卡面 |
| `HanBingJian_png.png` | 33,070 | 135×190 | 原奖励卡面 |
| `HongDuanQiang_png.png` | 32,625 | 135×190 | 原奖励卡面 |
| `HongLianZiJin_png.png` | 34,409 | 135×190 | 原奖励卡面 |
| `HunDuWangBi_png.png` | 31,566 | 135×190 | 原奖励卡面 |
| `HuoGong_png.png` | 36,499 | 135×190 | 原奖励卡面 |
| `HuoSha_png.png` | 53,070 | 135×190 | 原奖励卡面 |
| `JieDaoShaRen_png.png` | 34,428 | 135×190 | 原奖励卡面 |
| `Jiu_png.png` | 41,777 | 135×190 | 原奖励卡面 |
| `JueDou_png.png` | 37,299 | 135×190 | 原奖励卡面 |
| `LeBuSiShu_png.png` | 37,449 | 135×190 | 原奖励卡面 |
| `LeiSha_png.png` | 53,229 | 135×190 | 原奖励卡面 |
| `LiDaiTaoJiang_png.png` | 37,561 | 135×190 | 原奖励卡面 |
| `LieCuiDao_png.png` | 31,588 | 135×190 | 原奖励卡面 |
| `LuoJinXiaShiBLCX_png.png` | 37,701 | 135×190 | 原奖励卡面 |
| `MuNiuLiuMa_png.png` | 34,401 | 135×190 | 原奖励卡面 |
| `NanManRuQin_png.png` | 36,764 | 135×190 | 原奖励卡面 |
| `QiLinGong_png.png` | 32,066 | 135×190 | 原奖励卡面 |
| `QingGangJian_png.png` | 31,197 | 135×190 | 原奖励卡面 |
| `QingLongYanYueDao_png.png` | 32,686 | 135×190 | 原奖励卡面 |
| `RenWangDun_png.png` | 38,089 | 135×190 | 原奖励卡面 |
| `SanJianLiangRenDao_png.png` | 33,153 | 135×190 | 原奖励卡面 |
| `Sha_png.png` | 51,423 | 135×190 | 原奖励卡面 |
| `ShanDian_png.png` | 26,495 | 135×190 | 原奖励卡面 |
| `Shan_png.png` | 40,181 | 135×190 | 原奖励卡面 |
| `ShuiBoJian_png.png` | 36,653 | 135×190 | 原奖励卡面 |
| `ShuiYanQiJunBLCX_png.png` | 37,868 | 135×190 | 原奖励卡面 |
| `ShunShouQianYang_png.png` | 37,780 | 135×190 | 原奖励卡面 |
| `TaoYuanJieYi_png.png` | 39,005 | 135×190 | 原奖励卡面 |
| `Tao_png.png` | 41,034 | 135×190 | 原奖励卡面 |
| `TengJia_png.png` | 32,105 | 135×190 | 原奖励卡面 |
| `TianLeiRen_png.png` | 28,740 | 135×190 | 原奖励卡面 |
| `TieSuoLianHuan_png.png` | 40,629 | 135×190 | 原奖励卡面 |
| `WanJianQiFa_png.png` | 38,901 | 135×190 | 原奖励卡面 |
| `WuGuFengDeng_png.png` | 32,155 | 135×190 | 原奖励卡面 |
| `WuShuangXiuLuo_png.png` | 33,140 | 135×190 | 原奖励卡面 |
| `WuXieKeJi_png.png` | 37,512 | 135×190 | 原奖励卡面 |
| `WuZhongShengYou_png.png` | 35,431 | 135×190 | 原奖励卡面 |
| `XiangYuDao_png.png` | 32,255 | 135×190 | 原奖励卡面 |
| `YaJiaoQiang_png.png` | 31,381 | 135×190 | 原奖励卡面 |
| `YouHuoShePo_png.png` | 32,206 | 135×190 | 原奖励卡面 |
| `ZhangBaSheMao_png.png` | 32,566 | 135×190 | 原奖励卡面 |
| `ZhuGeLianNu_png.png` | 32,919 | 135×190 | 原奖励卡面 |
| `ZhuQueYuShan_png.png` | 34,501 | 135×190 | 原奖励卡面 |
| `battle-skill-18301.png` | 18,603 | 100×100 | 战技图标：首杀·击 |
| `battle-skill-18302.png` | 18,349 | 100×100 | 战技图标：首杀·群 |
| `battle-skill-18303.png` | 20,490 | 100×100 | 战技图标：狂风暴雨 |
| `battle-skill-18304.png` | 20,080 | 100×100 | 战技图标：首杀·属 |
| `battle-skill-18305.png` | 17,167 | 100×100 | 战技图标：酒豪·壹 |
| `battle-skill-18306.png` | 21,539 | 100×100 | 战技图标：铁索横江 |
| `battle-skill-18307.png` | 17,790 | 100×100 | 战技图标：双刃·壹 |
| `battle-skill-18308.png` | 19,521 | 100×100 | 战技图标：蓄锐·杀 |
| `battle-skill-18309.png` | 19,105 | 100×100 | 战技图标：蓄锐·伤 |
| `battle-skill-18310.png` | 17,029 | 100×100 | 战技图标：没羽箭 |
| `battle-skill-18311.png` | 21,168 | 100×100 | 战技图标：乱世无双 |
| `battle-skill-18312.png` | 21,200 | 100×100 | 战技图标：援资·杀 |
| `battle-skill-18313.png` | 18,326 | 100×100 | 战技图标：无相神功·壹 |
| `battle-skill-18314.png` | 20,531 | 100×100 | 战技图标：无相神功·贰 |
| `battle-skill-18315.png` | 17,940 | 100×100 | 战技图标：首杀·伤 |
| `battle-skill-18316.png` | 20,311 | 100×100 | 战技图标：酒豪·贰 |
| `battle-skill-18317.png` | 16,697 | 100×100 | 战技图标：汲天之力 |
| `battle-skill-18318.png` | 18,565 | 100×100 | 战技图标：双刃·贰 |
| `battle-skill-18319.png` | 19,028 | 100×100 | 战技图标：三板斧 |
| `battle-skill-18320.png` | 19,416 | 100×100 | 战技图标：致命一技 |
| `battle-skill-18321.png` | 19,576 | 100×100 | 战技图标：神智 |
| `battle-skill-18322.png` | 21,107 | 100×100 | 战技图标：无相神功·叁 |
| `battle-skill-18401.png` | 18,563 | 100×100 | 战技图标：不限·桃 |
| `battle-skill-18402.png` | 18,960 | 100×100 | 战技图标：生机复苏 |
| `battle-skill-18403.png` | 19,951 | 100×100 | 战技图标：援资·桃 |
| `battle-skill-18404.png` | 21,417 | 100×100 | 战技图标：援资·闪 |
| `battle-skill-18405.png` | 18,431 | 100×100 | 战技图标：逆势回春 |
| `battle-skill-18406.png` | 19,366 | 100×100 | 战技图标：抵御·锦 |
| `battle-skill-18407.png` | 20,230 | 100×100 | 战技图标：无懈返赐 |
| `battle-skill-18408.png` | 18,113 | 100×100 | 战技图标：燕回云翻 |
| `battle-skill-18409.png` | 15,847 | 100×100 | 战技图标：战前恢复 |
| `battle-skill-18410.png` | 19,781 | 100×100 | 战技图标：不限·闪 |
| `battle-skill-18411.png` | 17,475 | 100×100 | 战技图标：甘甜之恩 |
| `battle-skill-18412.png` | 21,176 | 100×100 | 战技图标：援资·酒 |
| `battle-skill-18413.png` | 19,776 | 100×100 | 战技图标：抵御·杀 |
| `battle-skill-18414.png` | 20,477 | 100×100 | 战技图标：绝对防御 |
| `battle-skill-18415.png` | 17,602 | 100×100 | 战技图标：七星续命 |
| `battle-skill-18416.png` | 21,151 | 100×100 | 战技图标：荆棘甲 |
| `battle-skill-18501.png` | 19,779 | 100×100 | 战技图标：首杀·汲 |
| `battle-skill-18502.png` | 18,436 | 100×100 | 战技图标：多多益善·壹 |
| `battle-skill-18503.png` | 17,068 | 100×100 | 战技图标：连绵不绝·壹 |
| `battle-skill-18504.png` | 17,170 | 100×100 | 战技图标：蓄锐·汲 |
| `battle-skill-18505.png` | 19,387 | 100×100 | 战技图标：锦囊·汲 |
| `battle-skill-18506.png` | 18,719 | 100×100 | 战技图标：属性·汲 |
| `battle-skill-18507.png` | 18,890 | 100×100 | 战技图标：无尽战意·壹 |
| `battle-skill-18508.png` | 20,165 | 100×100 | 战技图标：杀意齐神 |
| `battle-skill-18509.png` | 20,288 | 100×100 | 战技图标：战前整备 |
| `battle-skill-18510.png` | 19,246 | 100×100 | 战技图标：多多益善·贰 |
| `battle-skill-18511.png` | 21,470 | 100×100 | 战技图标：初始物资 |
| `battle-skill-18512.png` | 15,456 | 100×100 | 战技图标：连绵不绝·贰 |
| `battle-skill-18513.png` | 20,530 | 100×100 | 战技图标：回光返照 |
| `battle-skill-18514.png` | 19,819 | 100×100 | 战技图标：愈战愈勇 |
| `battle-skill-18515.png` | 20,163 | 100×100 | 战技图标：生命奉献 |
| `battle-skill-18516.png` | 19,096 | 100×100 | 战技图标：无尽战意·贰 |
| `battle-skill-18601.png` | 20,281 | 100×100 | 战技图标：阻截粮道·壹 |
| `battle-skill-18602.png` | 19,359 | 100×100 | 战技图标：手牌限制·壹 |
| `battle-skill-18603.png` | 18,731 | 100×100 | 战技图标：长臂猿 |
| `battle-skill-18604.png` | 21,131 | 100×100 | 战技图标：手牌限制·贰 |
| `battle-skill-18605.png` | 19,132 | 100×100 | 战技图标：先发制人 |
| `battle-skill-18606.png` | 22,895 | 100×100 | 战技图标：援资·锁 |
| `battle-skill-18607.png` | 19,074 | 100×100 | 战技图标：破浪解桥 |
| `battle-skill-18608.png` | 17,694 | 100×100 | 战技图标：吸魂汲魄 |
| `battle-skill-18609.png` | 19,654 | 100×100 | 战技图标：虚弱体魄 |
| `battle-skill-18610.png` | 20,403 | 100×100 | 战技图标：阻截粮道·贰 |
| `battle-skill-18611.png` | 20,519 | 100×100 | 战技图标：援资·兵 |
| `battle-skill-18612.png` | 21,834 | 100×100 | 战技图标：援资·拆 |
| `battle-skill-18613.png` | 15,521 | 100×100 | 战技图标：精疲力竭 |
| `battle-skill-18614.png` | 17,932 | 100×100 | 战技图标：火眼金睛 |
| `battle-skill-18615.png` | 16,578 | 100×100 | 战技图标：横扫千军 |
| `battle-skill-18616.png` | 18,509 | 100×100 | 战技图标：铜皮铁骨 |
| `battle-skill-18701.png` | 19,083 | 100×100 | 战技图标：股掌之间·壹 |
| `battle-skill-18702.png` | 18,230 | 100×100 | 战技图标：强健体魄·壹 |
| `battle-skill-18703.png` | 19,768 | 100×100 | 战技图标：挑三拣四·卡 |
| `battle-skill-18704.png` | 21,736 | 100×100 | 战技图标：意外之喜·战 |
| `battle-skill-18705.png` | 19,988 | 100×100 | 战技图标：意外之喜·卡 |
| `battle-skill-18706.png` | 21,860 | 100×100 | 战技图标：意外之喜·技 |
| `battle-skill-18707.png` | 17,626 | 100×100 | 战技图标：有备无患·卡 |
| `battle-skill-18708.png` | 18,534 | 100×100 | 战技图标：有备无患·体 |
| `battle-skill-18709.png` | 20,030 | 100×100 | 战技图标：废物利用 |
| `battle-skill-18710.png` | 19,593 | 100×100 | 战技图标：见钱眼开 |
| `battle-skill-18711.png` | 20,036 | 100×100 | 战技图标：以战养战 |
| `battle-skill-18712.png` | 20,430 | 100×100 | 战技图标：挑三拣四·战 |
| `battle-skill-18713.png` | 19,973 | 100×100 | 战技图标：挑三拣四·技 |
| `battle-skill-18714.png` | 19,441 | 100×100 | 战技图标：股掌之间·贰 |
| `battle-skill-18715.png` | 19,644 | 100×100 | 战技图标：强健体魄·贰 |
| `battle-skill-18716.png` | 19,955 | 100×100 | 战技图标：高级会员·壹 |
| `battle-skill-18717.png` | 19,566 | 100×100 | 战技图标：移花接木 |
| `battle-skill-18718.png` | 21,043 | 100×100 | 战技图标：高级会员·贰 |
| `battle-skill-18719.png` | 23,827 | 100×100 | 战技图标：以财生财 |
| `club.png` | 910 | 23×24 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `copper.png` | 31,266 | 140×140 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `diamond.png` | 837 | 23×24 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzArsenalAdd.png` | 5,357 | 76×76 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzArsenalBattleSelect.png` | 8,371 | 119×118 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzArsenalBg.png` | 1,346,394 | 1600×900 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzArsenalLeftBg.png` | 29,546 | 273×893 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzArsenalNameBg.png` | 929 | 128×28 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseBattleSkill1.png` | 17,761 | 125×124 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseBattleSkill2.png` | 20,236 | 124×124 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseBattleSkill3.png` | 20,037 | 124×124 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseBattleSkill4.png` | 18,264 | 124×124 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseSkill1.png` | 796 | 108×64 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseSkill2.png` | 785 | 108×64 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseSkill3.png` | 783 | 108×64 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseSkill4.png` | 787 | 108×64 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzBaseSkillBg1.png` | 3,269 | 88×45 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzDifferentSelectItemBg1.png` | 157,707 | 286×724 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzDifferentSelectItemBg2.png` | 158,108 | 286×724 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzDifferentSelectItemBg3.png` | 157,898 | 286×724 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzDifferentSelectItemBg4.png` | 157,251 | 286×723 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzDifferentSelectItemBg5.png` | 158,475 | 286×724 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzEventSelectItemBg.png` | 247,466 | 307×499 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzEventSelectLeftBg.png` | 125,296 | 363×884 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzEventSelectTitleBg.png` | 11,154 | 294×41 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapCityLockIcon.png` | 2,127 | 28×28 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapCityNameBg1.png` | 5,802 | 187×29 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapCityNameBg2.png` | 6,019 | 187×29 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapCityNameBg3.png` | 2,880 | 187×29 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapEnemyBg1.png` | 4,721 | 72×90 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapFinish.png` | 216 | 23×25 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMapIcon11.png` | 61,798 | 290×191 | 原城池及锁定状态 |
| `fqyzMapIcon11_an.png` | 55,158 | 290×191 | 原城池及锁定状态 |
| `fqyzMapIcon12.png` | 19,322 | 146×86 | 原城池及锁定状态 |
| `fqyzMapIcon12_an.png` | 17,438 | 146×86 | 原城池及锁定状态 |
| `fqyzMapIcon13.png` | 38,458 | 231×131 | 原城池及锁定状态 |
| `fqyzMapIcon13_an.png` | 34,182 | 231×131 | 原城池及锁定状态 |
| `fqyzMapIcon14.png` | 17,721 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon14_an.png` | 16,034 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon15.png` | 18,514 | 170×87 | 原城池及锁定状态 |
| `fqyzMapIcon15_an.png` | 17,770 | 170×87 | 原城池及锁定状态 |
| `fqyzMapIcon16.png` | 20,108 | 164×88 | 原城池及锁定状态 |
| `fqyzMapIcon16_an.png` | 18,134 | 164×88 | 原城池及锁定状态 |
| `fqyzMapIcon17.png` | 43,090 | 235×143 | 原城池及锁定状态 |
| `fqyzMapIcon17_an.png` | 40,660 | 235×143 | 原城池及锁定状态 |
| `fqyzMapIcon21.png` | 43,479 | 235×142 | 原城池及锁定状态 |
| `fqyzMapIcon21_an.png` | 40,328 | 235×142 | 原城池及锁定状态 |
| `fqyzMapIcon22.png` | 19,664 | 170×88 | 原城池及锁定状态 |
| `fqyzMapIcon22_an.png` | 18,344 | 170×88 | 原城池及锁定状态 |
| `fqyzMapIcon23.png` | 63,574 | 290×191 | 原城池及锁定状态 |
| `fqyzMapIcon23_an.png` | 58,931 | 290×191 | 原城池及锁定状态 |
| `fqyzMapIcon24.png` | 58,641 | 271×158 | 原城池及锁定状态 |
| `fqyzMapIcon24_an.png` | 54,482 | 271×158 | 原城池及锁定状态 |
| `fqyzMapIcon25.png` | 18,214 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon25_an.png` | 16,936 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon26.png` | 69,079 | 312×187 | 原城池及锁定状态 |
| `fqyzMapIcon26_an.png` | 63,715 | 312×187 | 原城池及锁定状态 |
| `fqyzMapIcon31.png` | 41,353 | 231×132 | 原城池及锁定状态 |
| `fqyzMapIcon31_an.png` | 38,126 | 231×132 | 原城池及锁定状态 |
| `fqyzMapIcon32.png` | 19,704 | 170×88 | 原城池及锁定状态 |
| `fqyzMapIcon32_an.png` | 18,260 | 170×88 | 原城池及锁定状态 |
| `fqyzMapIcon33.png` | 19,709 | 145×86 | 原城池及锁定状态 |
| `fqyzMapIcon33_an.png` | 18,389 | 145×86 | 原城池及锁定状态 |
| `fqyzMapIcon34.png` | 56,689 | 271×158 | 原城池及锁定状态 |
| `fqyzMapIcon34_an.png` | 52,583 | 271×158 | 原城池及锁定状态 |
| `fqyzMapIcon35.png` | 18,160 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon35_an.png` | 16,909 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon36.png` | 46,121 | 235×143 | 原城池及锁定状态 |
| `fqyzMapIcon36_an.png` | 42,952 | 235×143 | 原城池及锁定状态 |
| `fqyzMapIcon41.png` | 70,993 | 312×192 | 原城池及锁定状态 |
| `fqyzMapIcon41_an.png` | 65,728 | 312×192 | 原城池及锁定状态 |
| `fqyzMapIcon42.png` | 18,374 | 171×87 | 原城池及锁定状态 |
| `fqyzMapIcon42_an.png` | 17,079 | 171×87 | 原城池及锁定状态 |
| `fqyzMapIcon43.png` | 58,149 | 290×191 | 原城池及锁定状态 |
| `fqyzMapIcon43_an.png` | 53,552 | 290×191 | 原城池及锁定状态 |
| `fqyzMapIcon44.png` | 17,716 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon44_an.png` | 16,516 | 157×83 | 原城池及锁定状态 |
| `fqyzMapIcon45.png` | 16,749 | 161×80 | 原城池及锁定状态 |
| `fqyzMapIcon45_an.png` | 15,738 | 161×80 | 原城池及锁定状态 |
| `fqyzMapIcon46.png` | 40,927 | 235×142 | 原城池及锁定状态 |
| `fqyzMapIcon46_an.png` | 37,806 | 235×142 | 原城池及锁定状态 |
| `fqyzMapIcon47.png` | 53,974 | 271×159 | 原城池及锁定状态 |
| `fqyzMapIcon47_an.png` | 49,840 | 271×159 | 原城池及锁定状态 |
| `fqyzMapIcon48.png` | 19,754 | 164×87 | 原城池及锁定状态 |
| `fqyzMapIcon48_an.png` | 18,339 | 164×87 | 原城池及锁定状态 |
| `fqyzMapTimeBg.png` | 23,413 | 310×51 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketBg.png` | 1,157,165 | 1600×900 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg1_1.png` | 202,603 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg1_2.png` | 209,348 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg1_3.png` | 206,939 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg1_4.png` | 212,850 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg2_1.png` | 171,690 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg2_2.png` | 170,762 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg2_3.png` | 170,963 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemBg2_4.png` | 169,711 | 286×732 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzMarketItemSellOut.png` | 2,811 | 150×48 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzResultBg.png` | 24,581 | 1024×189 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzResultTitleLose.png` | 96,577 | 628×174 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzResultTitleWin.png` | 92,365 | 617×174 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzRewardsBg.png` | 1,182,979 | 1600×900 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzRewardsTitle.png` | 19,444 | 252×84 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzStageDetailBg0.png` | 499,711 | 1161×618 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fqyzStageDetailBg1.png` | 481,251 | 1161×618 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `fuqinyizhouMap1.png` | 2,114,997 | 1600×900 | 原地图底图 |
| `fuqinyizhouMap2.png` | 1,982,811 | 1600×900 | 原地图底图 |
| `fuqinyizhouMap3.png` | 1,891,529 | 1600×900 | 原地图底图 |
| `fuqinyizhouMap4.png` | 2,068,954 | 1600×900 | 原地图底图 |
| `fuqinyizhouMapBottomBg.png` | 372,029 | 1600×162 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `heart.png` | 872 | 23×24 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleBaseUIBtn116_32_normal.png` | 228 | 116×32 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleBaseUIBtn1Normal.png` | 18,895 | 182×58 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleBaseUIBtn1Over.png` | 17,604 | 182×58 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleBaseUICurrencyBg.png` | 1,651 | 146×33 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleBaseUITopNameBackBtn.png` | 2,753 | 47×37 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleBaseUITopNameBg.png` | 15,994 | 305×59 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `newStyleGameOverBg_png.png` | 557,404 | 1600×900 | 原场景面板/按钮/标记，按同名资源接入界面 |
| `spade.png` | 872 | 23×24 | 原场景面板/按钮/标记，按同名资源接入界面 |

</details>

本轮未改`campaign.mjs`、`mode.js`、`traits.js`、`adapters.js`与原配置表。运行包SHA审计与原神鱼/既有桌宠文件保护见第六节。

## 三、实现与红绿证据

- `model-red.log`先报`ERR_MODULE_NOT_FOUND`；实现只读城池投影后4项通过。覆盖7城位置、江陵单独可选、同城后续关卡、历史公安节点和月份跨年。
- `native-red/failure.json`在旧界面真实失败：`Journey must use the original scene composition, not the old dashboard`。替换后保留原坐标，并验证地图上没有旧列表卡片。
- `native-01/02`暴露上游全局transition会过渡缩放，短时把场景移出窗口。只对`.fq-scene`禁止过渡/动画后，正常和小窗口边界通过。
- `acceptance`虽然图片decode成功，但截图仍可能赶在CSS背景/合成线程更新之前。复查看到地图空底和预览纸张缺失，没有把该批截图当最终视觉通过；验证器现同时解码CSS纹理、等待字体，并要求3次连续截图像素一致。最终`delivery`截图已人工逐图复核关键画面。
- 关卡预览真实显示配置的敌人/铜钱/掉落说明；原奖励卡面59种覆盖102条奖励配置，89个战技图标来自各自资源。事件有`ClientShow`时使用原文字布局。
- 地图年月显示为相对“第1年 正月”，不虚构官方开局年份。运行页只保留1个视图；销毁时断开ResizeObserver。

## 四、性能分析

环境：Windows 10.0.26200 x64、AMD Ryzen 7 H 255 W/Radeon 780M、16逻辑CPU、Node24.21.0、Python3.12.10、Electron39.5.2、无名杀1.11.7、decadeUI1.5.1。
命令：`.\tools\verify-yjcm.ps1 -Case fuqin-ui -Output artifacts/fuqin-ui/delivery`；原始数据`delivery/fuqin-ui/result.json`，摘要`performance-summary.json`。独立真实Electron窗口；先展示四张地图后测20次热挂载，再采样120个requestAnimationFrame间隔。

| 路径 | 样本 | p50 ms | p95 ms | 最大 ms |
|---|---:|---:|---:|---:|
| 地图挂载至两个浏览器帧回调 | 20 | 33.1 | 33.6 | 33.6 |
| 静止地图rAF间隔 | 120 | 16.7 | 16.8 | 17 |
| 本地UI资源ResourceTiming | 118 | 13.6 | 37 | 56.3 |

挂载数据包含主动等待两个帧回调，不能当纯DOM构造耗时。rAF是浏览器回调，**不是GPU/PresentMon FPS**。资源协议的decodedBodySize为0，不能由此推断缓存命中或没有读盘；素材体积使用本地文件清单。

稳态：新增持续动画循环/轮询为0，1个ResizeObserver只在尺寸变化时工作；每次点击/选择重新绘制对应页。20次挂载都只有1个`.fq-shell`，地图DOM为72–82个节点。没有同机旧版等条件配对，因此不声称稳态性能提升或开销变化为0。

内存：采样前后JS heap为94,570,790→94,771,665字节，增长200,875字节（含采样数组与未强制GC的临时对象）。渲染进程工作集479,316→485,676KiB，private311,284→321,736KiB；GPU工作集1,214,248→1,189,040KiB。5个进程的数量和PID保持不变；原始进程逐项记录在result中。采样区间渲染/浏览器/GPU的累计CPU增量分别0.507132/0.070128/0.144327秒。这是短时观察，不证明长期无泄漏；GPU缓存仍有显著占用。

新增路径：启动读取1份UI清单和页面需要的本地图片，261张压缩PNG总体积22.44MB，图片解码后另占内存；切图频率取决于玩家操作。没有新增后台线程、系统服务或外部网络请求；读盘由既有Electron本地资源协议完成。奖励/购买继续写既有localStorage存档和备份，取消预览不写。导入器是显式开发命令，会访问官方资源并写缓存，4个下载worker不驻留于游戏。整局CDP记录没有完成外部网络请求。

## 五、实机运行记录

证据路径相对独立游戏的`artifacts/fuqin-ui/`，每次测试使用独立profile，未修改试玩存档；交互窗口串行运行。

| 验证 | 实际输出 / 证据 | 覆盖 |
|---|---|---|
| `-Case fuqin-ui -Output artifacts/fuqin-ui/delivery` | `passed:true,captures:16,interactions:3,elapsedMs:46809`；`delivery/fuqin-ui/result.json` | 原地图/预览/选将/难度/武库/库存/事件/奖励/商店/替换/结算及小窗口，所有img与CSS背景可解码 |
| `-Case fuqin-flow -Output artifacts/fuqin-ui/full-flow-01` | `passed:true`，两场自然战斗，总35,453ms | 第1关胜利、奖励选择/重载不重复结算、历史和解、继续第19关自然终局；第19关仍属于Region1，未宣称跨区域自然通关 |
| `-Case chibi-flow -Output artifacts/fuqin-ui/chibi-final` | `passed:true,selections:29,battles:1,outcome:reward,elapsedMs:18099` | 29版本ID搜索、15家族切换、旧退役存档保留、头像实际显示、群鱼第1关自然终局 |

UI16幅截图：setup、difficulty、arsenal、map-1、stage-preview、reward、inventory、event、shop、replace、won、lost、map-2、map-3、map-4、small-map。地图/预览/武库/事件/奖励与1024×720窗口截图均直接查看；最终界面使用原色调、面板与实际城池。保存逻辑确认：预览关闭后存档字符串不变；选择奖励新增技能；购买后铜钱500→420、售罄且只获得一次；历史选择增加100铜钱并开放第19关。

最后总览复查发现商店库存栏与“继续行军”按钮相交，已将商店库存移至左下；相同16画面/3交互复验于`visual-delivery/fuqin-ui/result.json`通过，46,495ms。`visual-delivery/fuqin-ui/shop.png`已打开确认无重叠；本报告性能数据仍明确取前一批`delivery`，没有把两批数字混算。

UI覆盖使用受控征程状态来打开各页；它不能证明完整通关或32关全部自然可达。自然战斗证据只对应上表独立flow运行。置灰边界：首张地图6个未解锁城池与后续区域按钮不可点击，未开技能槽显示锁定。正常视口内容1426×838，场景1426×802.125；小窗口测试会保留等比留白。

上游启动TypeScript模块MIME及“你知道吗”提示加载错误保留在各自result；性能批`delivery`的errors为空，但最后`visual-delivery`又记录了这两条启动错误。16画面与3项操作仍通过；这些既有启动问题本轮没有修复，不宣称全批零错误。没有自动验证官方动画/解锁树，因为工程接入的是静态PNG和本地规则，未接入官方播放器、账号或服务器。

## 六、测试与验证

- `node --test tests/*.test.mjs`：81/81通过，0失败，537.8876ms；`node-tests-final.log`。
- 新UI-model聚焦：4/4通过，红绿记录`model-red.log`与`model-green.log`。
- 对desktop/extensions/tests/tools的33个顶层JS/MJS/CJS逐个`node --check`：全部通过；`syntax-final.log`。TypeScript协议由assemble的esbuild实际编译。
- `E:/Work/dsh-pet-0/.venv/Scripts/python.exe -m ruff check games/feiyu_sanguosha_noname/tools`：`All checks passed!`；`ruff-final.log`。
- `node artifacts/chibi/review/audit-runtime-sha.mjs --strict`：352/352源包副本SHA相同，0待同步、0重复目标；8个原神鱼文件和16个既有桌宠脏文件未变，原神鱼角色定义未变。结果留存`runtime-sha-audit.json`与`runtime-audit-final.log`。
- 报告纪律门：`E:/Work/dsh-pet-0/.venv/Scripts/python.exe -m pytest -q tests/test_pr_report_discipline.py`，393 passed in 5.17s；`report-tests-final.log`。
- `git diff --check`通过；仅有既有文件的LF/CRLF提示，无空白错误。运行包已由`node tools/assemble.mjs --sync-only`同步。
- 本轮仅改独立Electron游戏及文档，不改桌宠模型、配置、生命周期、线程或平台分支；运行独立游戏全量Node套件，不运行桌宠全量pytest。报告纪律检查单独运行。未提交/推送，不宣称分支合并门或高负载时序3遍已经通过。

## 七、限制与回滚

原版贴图/坐标复现不等于逐像素或全套动画复刻；选将、库存和本地全解锁武库保留适应现有玩法的控件。自然测试不是全32关战役通关。第29关技能ID464等既有官方资料缺项仍见规则报告。
女管理员咕咕嘎嘎重绘仍未完成：用户已授权CLI/API备用，但本机缺OPENAI_API_KEY，旧男管理员PNG没有冒充更正后的结果；女性规则身份与两版技能已在前轮更正。后续断点见`.scratch/feiyu-chibi/HANDOFF.md`。

回滚使用本轮before快照恢复对应UI/验证/assemble文件，移除本轮新增源UI目录和ui-model后同步运行包；勿清理试玩profile。征程格式和存档键未改变，旧数据无需迁移；先备份当前源码和用户存档。当前运行包位于`export/FeiyuSanguosha/`，必须整目录保留。
