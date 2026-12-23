'use client';

// Первый экран страницы и две детали, общие с анкетой (`BotLink`, `Examples`).

import { APP_BOT, PAYOUT, RATES } from './content';

// Только выплаты и ссылка на бота. Вопросы и бонусы —
// в гайде, на вкладке «Добро пожаловать».
export function Landing({ onStart }: { onStart: () => void }) {
  return (
    <main className="cr-main">
      <section className="cr-hero cr-panel">
        <span className="cr-pill">Набор креаторов · открыт</span>
        <h1>Снимайте ролики про V CUT и получайте деньги</h1>
        <p className="cr-lead">
          V CUT — бот в Telegram, который сам монтирует видео «на камеру»: вырезает паузы и оговорки, ставит субтитры.
        </p>
        <div className="cr-actions">
          <button className="cr-btn cr-btn--acc" onClick={onStart}>Пройти анкету — 2 минуты</button>
          <BotLink />
        </div>
        <Lens />
      </section>

      <BeforeAfter />

      <section className="cr-sec" id="rates">
        <h2>Сколько платим</h2>
        <p className="cr-sub">Три варианта — выбираете один, потом можно поменять.</p>
        <div className="cr-grid cr-grid--3">
          {RATES.map((r) => (
            <div key={r.id} className="cr-card cr-rate">
              <span className="cr-tag">{r.tag}</span>
              <b className="cr-num">{r.num}</b>
              <p className="cr-unit">{r.unit}</p>
              <p>{r.text}</p>
              <Examples id={r.id} />
            </div>
          ))}
        </div>
      </section>

      <section className="cr-sec">
        <h2>Как выплачиваем</h2>
        <dl className="cr-card cr-rows">
          {PAYOUT.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <p className="cr-note cr-mt">
          *Накрутка — это ненастоящие просмотры, лайки и переходы: купленные в сервисах, от ботов или фейковых аккаунтов.
          Находим накрутку — выплата отменяется.
        </p>
      </section>

      <section className="cr-sec cr-panel">
        <h2>Начните с анкеты</h2>
        <p className="cr-sub">Ответите на вопросы — откроется следующий шаг.</p>
        <div className="cr-actions">
          <button className="cr-btn cr-btn--acc" onClick={onStart}>Пройти анкету</button>
          <BotLink />
        </div>
      </section>
    </main>
  );
}

// Ролики «до» и «после»: файлы — в `public/clips/`, пути — сюда. Пока путей нет, место
// под видео видно только на локальном сервере: пустые рамки на живой странице не показываем.
const CLIPS = [
  { tag: 'До', text: 'Как сняли: с паузами и оговорками', src: '' },
  { tag: 'После', text: 'Как смонтировал бот', src: '' },
];

function BeforeAfter() {
  if (process.env.NODE_ENV === 'production' && CLIPS.some((c) => !c.src)) return null;
  return (
    <section className="cr-sec">
      <h2>Что делает бот</h2>
      <p className="cr-sub">Один и тот же ролик до и после монтажа.</p>
      <div className="cr-clips">
        {CLIPS.map((c) => (
          <figure key={c.tag} className="cr-card cr-clip-v">
            {c.src ? <video src={c.src} controls playsInline preload="metadata" /> : <div className="cr-clip-empty">Здесь будет видео</div>}
            <figcaption><b>{c.tag}</b><span>{c.text}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

// Дорожка звука: 1–9 — громкость речи, 0 — пауза. Числа постоянные, чтобы сервер и браузер рисовали одно и то же.
const WAVE = [3, 6, 8, 5, 9, 6, 4, 0, 0, 0, 0, 5, 8, 6, 9, 7, 4, 6, 3, 0, 0, 0, 4, 7, 9, 6, 8, 5, 0, 0, 0, 0, 0, 3, 6, 9, 7, 5, 8, 4, 0, 0, 0, 6, 8, 5, 9, 6, 7, 3];

/** Стеклянная линза над дорожкой: снаружи паузы видны, под линзой их уже нет — то, что делает бот.
 *  Увеличение — вторая копия дорожки внутри линзы, а не SVG-преломление: его умеет только Chromium. */
function Lens() {
  const bars = WAVE.map((h, i) => <i key={i} className={h ? '' : 'is-gap'} style={h ? { height: h * 10 + '%' } : undefined} />);
  return (
    <div className="cr-wave" aria-hidden>
      <div className="cr-bars">{bars}</div>
      <div className="cr-lens"><div className="cr-bars cr-bars--in">{bars}</div></div>
    </div>
  );
}

export function BotLink() {
  return (
    <a className="cr-btn cr-btn--ghost" href={'https://t.me/' + APP_BOT} target="_blank" rel="noopener noreferrer">
      Посмотреть бот @{APP_BOT} ↗
    </a>
  );
}

/** Примеры заработка по ставке: на лендинге и под вариантом оплаты в анкете. */
export function Examples({ id }: { id: string }) {
  const r = RATES.find((x) => x.id === id);
  if (!r?.examples.length) return null;
  return (
    <span className="cr-ex">
      {r.examples.map(([a, b]) => <span key={a}><span>{a}</span><b>{b}</b></span>)}
    </span>
  );
}
