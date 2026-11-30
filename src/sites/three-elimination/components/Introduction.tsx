import { NumberValue, QuizTitle } from './Multiples';
import { AuthorNames } from './AuthorNames';

export function Introduction({ mainCount, dlcCount }: { mainCount: number; dlcCount: number }) {
  return (
    <div className="introduction">
      <section className="abstract" aria-labelledby="abstract-title">
        <h2 id="abstract-title">摘要</h2>
        <div className="opening">
          <p>
            <strong>欢迎来到 PQR！</strong>
            <br />
            这是 P&amp;KU 群在每周五晚{' '}
            <span className="number-run">
              <span data-multiple="">21</span>:<span data-multiple="">00</span>
            </span>{' '}
            举行的 Quiz / 微型谜题企划 P&amp;ku Quiz Research！本期主题是
            <span className="inline-title">
              「<QuizTitle />」
            </span>
            。
          </p>
          <p>
            前四期企划分别为「说文解字」「缩略」「unicode+1」「保护隐私」。PQR
            每期围绕一种共同的规则展开，将日常问答与文字、数字、符号的变化结合起来，再把群聊中的题目整理成可以随时游玩的线上存档。本期正篇收录{' '}
            <NumberValue value={mainCount} /> 题，另有 <NumberValue value={dlcCount} /> 道
            DLC，保留原有题序、署名和分数。作答时可从句式、标点与上下文寻找线索，在各题「解.」处填写答案。解题进度自动保存在当前浏览器中，方便下次继续。
          </p>
        </div>
        <p className="recruitment">
          如果您愿意一起建设每周五的 PQR 企划（P&amp;ku Quiz
          Research），无论是出题、提供企划灵感，还是协助归档与设计每期内容，都欢迎私聊
          Winfrid，和我们共同发现变体 Quiz 的乐趣——
        </p>
        <p className="contacts">
          <span>
            QQ 群号：<span className="number-run">649943168</span>
          </span>
          <span>公众号：PKU谜协</span>
        </p>
        <dl className="staff-credits">
          <div>
            <dt>策划</dt>
            <dd>Gary</dd>
          </div>
          <div>
            <dt>谜题</dt>
            <dd>
              <AuthorNames
                authors={['Winfrid', 'ClashのRPC', 'Gary', 'CALS', 'proton', '孔明七星']}
              />
            </dd>
          </div>
          <div>
            <dt>网站设计</dt>
            <dd>浅眠</dd>
          </div>
          <div>
            <dt>技术支持</dt>
            <dd>JCarlson</dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="rules-chapter-title">
        <h2 className="section-heading" id="rules-chapter-title">
          <span>1</span> 规则与例题
        </h2>
        <div id="rules">
          <p>
            <strong>规则：</strong>题目中所隐去的数均为 <span data-multiple="">3</span>{' '}
            的倍数。请根据剩余信息回答问题。
          </p>
          <section className="rule-example" aria-labelledby="example-title">
            <h3 id="example-title">
              <strong>例题.</strong>刘备<span data-multiple="">三</span>顾茅庐请出的军师是谁？
            </h3>
            <dl className="example-steps">
              <div>
                <dt>题面</dt>
                <dd>刘备顾茅庐请出的军师是谁？</dd>
              </div>
              <div>
                <dt>
                  <em>解.</em>
                </dt>
                <dd>诸葛亮</dd>
              </div>
              <div>
                <dt>
                  <em>解析.</em>
                </dt>
                <dd>
                  「<span data-multiple="">三</span>」是 <span data-multiple="">3</span>{' '}
                  的倍数，被隐去了；还原「<span data-multiple="">三</span>顾茅庐」即可答出诸葛亮。
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </section>
    </div>
  );
}
