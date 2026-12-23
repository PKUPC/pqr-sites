export function About({ mainCount, dlcCount }: { mainCount: number; dlcCount: number }) {
  return (
    <section className="episode-about" aria-labelledby="about-title">
      <div className="episode-intro">
        <div>
          <h2 className="row" id="about-title">
            关于本期 <span className="stripes" aria-hidden="true" />
          </h2>
          <p>
            <strong>欢迎来到 PQR！</strong>这是 P&amp;KU 群在每周五晚 21:00 举行的 Quiz /
            微型谜题企划 P&amp;ku Quiz Research！前五次企划分别为「说文解字」「缩写」「unicode+1」
            <span>「保护隐私！」</span>「三消」。
          </p>
          <p>
            第六期《调频广播》收录 {mainCount} 道正篇和 {dlcCount} 道彩蛋题。如果您愿意建设每周五的
            PQR 企划，无论是出题、提供企划灵感，亦或是帮助归档与设计每次的内容，都欢迎私聊
            Winfrid，和我们共同发现变体 Quiz 的乐趣！
          </p>
        </div>
        <div className="episode-rules">
          <h3>群内活动规则</h3>
          <ol>
            <li>
              可以使用搜索，但不能使用大模型<span>直接询问谜题的答案。</span>
            </li>
            <li>
              在企划中，我们不进行首杀记录，不设置回答限制。希望大家在看到与自己相同的答案出现后，避免刷屏，注意公屏观感，让大家都能享受
              <span>观看解谜的乐趣。</span>
            </li>
            <li>
              尽量不要在同一道题回答超过两次。<span>请仔细斟酌后回答～</span>
            </li>
          </ol>
        </div>
      </div>
      <div className="episode-credits">
        <h3>制作名单</h3>
        <dl>
          <dt>出品</dt>
          <dd>PQRST</dd>
          <dt>策划</dt>
          <dd>灵感来源自 FDU pher 的 lzy</dd>
          <dt>谜题</dt>
          <dd>Winfrid, proton, ClashのRPC, Gary, 浅眠</dd>
          <dt>网站设计</dt>
          <dd>浅眠</dd>
          <dt>技术支持</dt>
          <dd>JCarlson</dd>
        </dl>
        <div className="episode-contact">
          <span>QQ 群号 649943168</span>
          <span>微信公众号「PKU谜协」</span>
          <a href="/">pqr.pkupuzzle.art</a>
        </div>
      </div>
    </section>
  );
}
