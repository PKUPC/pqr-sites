# 第 2 期《缩略》

- 站点 ID 为 `missing-abbreviations`，本地路径为 `/missing-abbreviations/`。
- 存档入口见 [本期页面](https://pqr.pkupuzzle.art/missing-abbreviations/)。

## 维护入口

- [题库](../../src/sites/missing-abbreviations/puzzles.json) 维护题面、答案和提示，调整题序时保留题目 ID。
- [题卡](../../src/sites/missing-abbreviations/components/PuzzleCard.tsx) 维护本期题面和交互。[页面样式](../../src/sites/missing-abbreviations/style.css) 和 [无障碍样式](../../src/sites/missing-abbreviations/accessibility.css) 均在站点目录下。
- [浏览器回归](../../tests/browser/quiz.spec.ts) 覆盖错误答案、多个正确答案、进度保存、筛选和排序。
- [多标签页答题](../rules/development.md#多标签页答题) 用本期长题列表验证缓存恢复。检查列表末尾的未提交输入、焦点和滚动位置。若另一页已答对，接管后应显示最新答案和进度。
