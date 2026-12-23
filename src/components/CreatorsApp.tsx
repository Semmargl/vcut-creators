'use client';

// Страница набора креаторов:
// лендинг → анкета → «вы прошли» → гайд (ТЗ из 2 роликов с референсами прямо на сайте, съёмка, дедлайн,
// отправка ссылок на оба ролика в Instagram).
//
// Без аккаунта и без своего бэкенда. Два действия уходят в @v_cut_support готовыми сообщениями
// (`t.me/<ник>?text=`), и дальше работает уже готовая воронка бота поддержки:
//   1) «готов(а) снимать — пришлите сценарий» → карточка `ambassador-test`, бот начисляет 3 монтажа;
//   2) «вот ссылка на ролик» → `ambassador-link-received`, ссылка уходит команде на проверку кнопкой.
// Прогресс держим в localStorage, чтобы перезагрузка и возврат через день не сбрасывали выбор.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  APP_BOT, BONUSES, FAQ, INSTA_RE, PERKS, SCRIPTS, SHOOT, SOLO, SUPPORT_USER, TEXT_MAX,
  isTraffic, linkMessage, normalizeProfile, reelId, startParts, stepsFor, supportLink,
  type Step,
} from './content';
import { BotLink, Examples, Landing } from './Landing';

type Answers = Record<string, string | string[]>;
type View = 'land' | 'quiz' | 'pass' | 'guide' | 'done';
type State = {
  view: View;
  step: number;
  answers: Answers;
  tab: number;
  deadline: string;        // YYYY-MM-DD
  asked: boolean;          // нажал «получить монтажи»
  links: Record<string, string>;   // ссылка на каждый ролик ТЗ: id сценария → ссылка
  own: boolean;            // «снял(а) оба сам(а) для этого задания»
};
const KEY = 'vcut_creators_v5';   // v5 — ТЗ из 2 роликов, ссылок две (22.12); старое состояние не подходит
const INIT: State = {
  view: 'land', step: 0, answers: {}, tab: 0,
  deadline: '', asked: false, links: {}, own: false,
};
const TABS = ['Добро пожаловать', 'ТЗ: 2 ролика', 'Съёмка и монтаж', 'Дедлайн', 'Отправка'];

export default function CreatorsApp() {
  const [st, setSt] = useState<State>(INIT);
  const [ready, setReady] = useState(false);
  const set = (p: Partial<State>) => setSt((s) => ({ ...s, ...p }));

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = { ...INIT, ...JSON.parse(raw) } as State;
        if (!s.answers || typeof s.answers !== 'object') s.answers = {};
        s.step = Math.min(Math.max(0, s.step | 0), stepsFor(s.answers).length - 1);
        s.tab = Math.min(Math.max(0, s.tab | 0), TABS.length - 1);
        if (!s.links || typeof s.links !== 'object') s.links = {};
        setSt(s);
      }
    } catch {
      /* битый JSON — начинаем заново */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      /* приватный режим Safari — без сохранения */
    }
  }, [ready, st]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [st.view, st.step, st.tab]);

  const steps = stepsFor(st.answers);
  const passed = st.view === 'pass' || st.view === 'guide' || st.view === 'done';
  // С трафиком гайда нет: ни вкладок, ни дедлайна — только чат поддержки.
  const traffic = passed && isTraffic(st.answers);
  const inGuide = passed && !traffic;

  return (
    <div className="cr">
      {inGuide && st.view !== 'done' && <DeadlineBar deadline={st.deadline} onPick={() => set({ view: 'guide', tab: 3 })} />}
      <header className="cr-top">
        <a className="cr-brand" href="/" onClick={(e) => { e.preventDefault(); set({ view: passed ? 'pass' : 'land' }); }}>
          <span className="cr-logo" aria-hidden>V</span>
          <span>V CUT <b>Креаторы</b></span>
        </a>
        {st.view === 'land' && (
          <button className="cr-btn cr-btn--ghost cr-btn--sm" onClick={() => set({ view: 'quiz', step: 0 })}>Пройти анкету</button>
        )}
        {inGuide && (
          <nav className="cr-topnav">
            <button className="cr-btn cr-btn--ghost cr-btn--sm" onClick={() => set({ view: 'guide', tab: 4 })}>Отправка</button>
            <button className="cr-btn cr-btn--ghost cr-btn--sm" onClick={() => set({ view: 'guide' })}>Гайд</button>
          </nav>
        )}
      </header>

      {st.view === 'land' && <Landing onStart={() => set({ view: 'quiz', step: 0 })} />}
      {st.view === 'quiz' && (
        <Quiz
          steps={steps}
          step={st.step}
          answers={st.answers}
          onAnswer={(k, v) => setSt((s) => ({ ...s, answers: { ...s.answers, [k]: v } }))}
          onBack={() => (st.step === 0 ? set({ view: 'land' }) : set({ step: st.step - 1 }))}
          onNext={() => (st.step === steps.length - 1 ? set({ view: 'pass' }) : set({ step: st.step + 1 }))}
        />
      )}
      {traffic && <TrafficPass st={st} set={set} />}
      {inGuide && st.view === 'pass' && <Pass st={st} set={set} />}
      {inGuide && st.view === 'guide' && <Guide st={st} set={set} />}
      {inGuide && st.view === 'done' && <Done st={st} set={set} />}

      {/* Адрес с api — намеренно: cutpause.online из России открывается с обрывами. */}
      <footer className="cr-foot">
        <span>V CUT — бот @{APP_BOT}, монтаж роликов «на камеру» в Telegram.</span>
        <span>
          <a href="https://api.cutpause.online/privacy">Политика конфиденциальности</a> · <a href="https://api.cutpause.online/terms">Условия</a> ·{' '}
          <a href={'https://t.me/' + SUPPORT_USER}>Поддержка</a>
        </span>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------- дедлайн

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEK = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function human(s: string): string {
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`;
}
function plural(n: number, one: string, few: string, many: string): string {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}
function daysLeft(s: string): number {
  const [y, m, d] = s.split('-').map(Number);
  const end = new Date(y, m - 1, d, 23, 59, 59).getTime();
  return Math.ceil((end - Date.now()) / 86400000) - 1;
}

function DeadlineBar({ deadline, onPick }: { deadline: string; onPick: () => void }) {
  if (!deadline) {
    return <button className="cr-bar" onClick={onPick}>Выберите дедлайн →</button>;
  }
  const n = daysLeft(deadline);
  const text =
    n < 0 ? 'Дедлайн прошёл — всё равно присылайте ссылки, посмотрим'
      : n === 0 ? `Дедлайн сегодня, ${human(deadline)}`
        : `Дедлайн ${human(deadline)} · осталось ${n} ${plural(n, 'день', 'дня', 'дней')}`;
  return <button className={'cr-bar' + (n < 0 ? ' is-late' : '')} onClick={onPick}>{text}</button>;
}

// ---------------------------------------------------------------- анкета

function Quiz({
  steps, step, answers, onAnswer, onBack, onNext,
}: {
  steps: Step[];
  step: number;
  answers: Answers;
  onAnswer: (k: string, v: string | string[]) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const s = steps[step];
  const val = answers[s.key];
  const last = step === steps.length - 1;
  const picked = Array.isArray(val) ? val : val ? [val] : [];
  const extra = s.kind !== 'text' && s.extra && picked.includes(s.extra.on) ? s.extra : null;
  const str = (k: string) => (typeof answers[k] === 'string' ? (answers[k] as string) : '');
  const canNext = s.kind === 'text' || (picked.length > 0 && (!extra || !!str(extra.key).trim()));

  const pick = (id: string) => {
    if (s.kind === 'text') return;
    if (s.kind === 'one') {
      onAnswer(s.key, id);
      return;
    }
    const cur = Array.isArray(val) ? val : [];
    if (cur.includes(id)) onAnswer(s.key, cur.filter((x) => x !== id));
    // «Блога нет» исключает темы блога, и наоборот.
    else if (SOLO.includes(id)) onAnswer(s.key, [id]);
    else {
      const next = [...cur.filter((x) => !SOLO.includes(x)), id];
      if (s.max && next.length > s.max) return;
      onAnswer(s.key, next);
    }
  };

  return (
    <main className="cr-main cr-quiz">
      <div className="cr-progress" aria-label={`Шаг ${step + 1} из ${steps.length}`}>
        <i style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>
      <section className="cr-panel">
      <p className="cr-count">Шаг {step + 1} / {steps.length}</p>
      <h1 className="cr-q">{s.title}</h1>
      <p className="cr-sub">{s.sub}</p>

      {s.kind === 'text' ? (
        <Area label={s.label} placeholder={s.placeholder} value={str(s.key)} rows={7} onChange={(v) => onAnswer(s.key, v)} />
      ) : (
        <div className="cr-opts" role={s.kind === 'one' ? 'radiogroup' : 'group'}>
          {s.options.map((o) => {
            const on = Array.isArray(val) ? val.includes(o.id) : val === o.id;
            return (
              <Fragment key={o.id}>
              <button
                type="button"
                role={s.kind === 'one' ? 'radio' : 'checkbox'}
                aria-checked={on}
                className={'cr-opt' + (on ? ' is-on' : '')}
                onClick={() => pick(o.id)}
              >
                <span className="cr-opt-t">{o.title}</span>
                {o.hint && <span className="cr-opt-h">{o.hint}</span>}
                {s.key === 'pay' && <Examples id={o.id} />}
                <span className={'cr-mark' + (s.kind === 'many' ? ' cr-mark--sq' : '')} aria-hidden />
              </button>
              {/* Сразу под своим вариантом: внизу списка на телефоне поле не видно. */}
              {extra?.on === o.id && (
                <Area label={extra.label} placeholder={extra.placeholder} value={str(extra.key)} rows={4} onChange={(v) => onAnswer(extra.key, v)} />
              )}
              </Fragment>
            );
          })}
        </div>
      )}

      <div className="cr-nav">
        <button className="cr-btn cr-btn--ghost" onClick={onBack}>Назад</button>
        {s.kind === 'text' && !str(s.key).trim() ? (
          <button className="cr-btn cr-btn--light" onClick={onNext}>Пропустить</button>
        ) : (
          <button className="cr-btn cr-btn--acc" disabled={!canNext} onClick={onNext}>{last ? 'Готово' : 'Дальше'}</button>
        )}
      </div>
      </section>
    </main>
  );
}

function Area({ label, value, onChange, ...rest }: {
  label: string; placeholder: string; value: string; rows: number; onChange: (v: string) => void;
}) {
  return (
    <label className="cr-field">
      <span>{label}</span>
      <textarea {...rest} maxLength={TEXT_MAX} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

// ---------------------------------------------------------------- «вы прошли»

type Bind = { st: State; set: (p: Partial<State>) => void };

function MontagesButton({ st, set, primary, label = 'Получить 3 монтажа в Telegram' }: Bind & { primary?: boolean; label?: string }) {
  const { text, more } = useMemo(() => startParts(st.answers), [st.answers]);
  return (
    <>
    <a
      className={'cr-btn ' + (primary ? 'cr-btn--acc' : 'cr-btn--light')}
      href={supportLink(text)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => set({ asked: true })}
    >
      {st.asked ? 'Открыть чат ещё раз' : label}
    </a>
    {more && (
      <div className="cr-text">
        <div className="cr-text-head">
          <span>Рассказ о себе не поместился — отправьте его вторым сообщением</span>
          <Copy text={more} />
        </div>
        <p className="cr-clip">{more}</p>
      </div>
    )}
    </>
  );
}

function TrafficPass({ st, set }: Bind) {
  return (
    <main className="cr-main">
      <section className="cr-hero cr-panel">
        <span className="cr-pill cr-pill--ok">Анкета готова</span>
        <h1>Обсудим условия лично</h1>
        <p className="cr-lead">
          Снимать тестовое не нужно. Откроется чат @{SUPPORT_USER} с готовым сообщением: отправьте его, и мы ответим там же.
        </p>
        <div className="cr-cta">
          <MontagesButton st={st} set={set} primary label="Написать в поддержку" />
          <BotLink />
        </div>
      </section>
      <button className="cr-link cr-mt" onClick={() => set({ view: 'quiz', step: 0 })}>Изменить ответы анкеты</button>
    </main>
  );
}

function Pass({ st, set }: Bind) {
  const { text } = useMemo(() => startParts(st.answers), [st.answers]);
  return (
    <main className="cr-main">
      <section className="cr-hero cr-panel">
        <span className="cr-pill cr-pill--ok">Анкета готова</span>
        <h1>Добро пожаловать в креаторы V CUT</h1>
        <p className="cr-lead">Два ролика по нашему ТЗ — в ваш Instagram. Дату выбираете сами.</p>
      </section>
      <ol className="cr-steps cr-steps--big">
        <li>
          <a className="cr-step" href={supportLink(text)} target="_blank" rel="noopener noreferrer" onClick={() => set({ asked: true })}>
            <b>Заберите 3 бесплатных монтажа</b>
            <span>Откроется чат @{SUPPORT_USER} с готовым сообщением — просто отправьте его.</span>
          </a>
        </li>
        <li>
          <button className="cr-step" onClick={() => set({ view: 'guide', tab: 1 })}>
            <b>Снимите 2 ролика по ТЗ</b><span>Примеры роликов вы найдёте в гайде, повторите подачу референса.</span>
          </button>
        </li>
        <li>
          <a className="cr-step" href={'https://t.me/' + APP_BOT} target="_blank" rel="noopener noreferrer">
            <b>Смонтируйте и опубликуйте</b><span>Монтаж в @{APP_BOT}, публикация в вашем Instagram.</span>
          </a>
        </li>
        <li>
          <button className="cr-step" onClick={() => set({ view: 'guide', tab: 4 })}>
            <b>Пришлите ссылки</b><span>Прямо на сайте, во вкладке «Отправка». Проверим и вернёмся с ответом.</span>
          </button>
        </li>
      </ol>
      <div className="cr-cta">
        <MontagesButton st={st} set={set} />
        <button className="cr-btn cr-btn--acc" onClick={() => set({ view: 'guide', tab: 0 })}>Далее</button>
      </div>
      <button className="cr-link cr-mt" onClick={() => set({ view: 'quiz', step: 0 })}>Изменить ответы анкеты</button>
    </main>
  );
}

// ---------------------------------------------------------------- гайд

function Guide({ st, set }: Bind) {
  const t = st.tab;
  const tabs = useRef<HTMLDivElement>(null);
  // На телефоне пять вкладок не влезают: без прокрутки полосы человек не видит, на какой он вкладке.
  // Двигаем саму полосу, а не scrollIntoView — тот сдвинул бы и страницу.
  useEffect(() => {
    const box = tabs.current;
    const on = box?.children[t] as HTMLElement | undefined;
    if (box && on) box.scrollLeft += on.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - on.offsetWidth) / 2;
  }, [t]);
  return (
    <main className="cr-main">
      <p className="cr-kicker">Гайд</p>
      <div className="cr-tabs" role="tablist" ref={tabs}>
        {TABS.map((x, i) => (
          <button key={x} role="tab" aria-selected={i === t} className={'cr-tab' + (i === t ? ' is-on' : '')} onClick={() => set({ tab: i })}>
            {x}
          </button>
        ))}
      </div>

      <article className="cr-article" role="tabpanel">
        {t === 0 && <Welcome st={st} set={set} />}
        {t === 1 && <Scripts />}
        {t === 2 && (
          <>
            <h2>Съёмка и монтаж.</h2>
            <ol className="cr-steps">{SHOOT.map((s) => <li key={s}>{s}</li>)}</ol>
          </>
        )}
        {t === 3 && <section className="cr-panel cr-article"><Deadline st={st} set={set} /></section>}
        {t === 4 && <section className="cr-panel cr-article"><Submit st={st} set={set} /></section>}

        <div className="cr-nav">
          <button className="cr-btn cr-btn--ghost" onClick={() => (t === 0 ? set({ view: 'pass' }) : set({ tab: t - 1 }))}>Назад</button>
          {t < TABS.length - 1 && <button className="cr-btn cr-btn--light" onClick={() => set({ tab: t + 1 })}>Далее</button>}
        </div>
      </article>
    </main>
  );
}

function Welcome({ st, set }: Bind) {
  return (
    <>
      <section className="cr-panel cr-article">
      <h2>Тестовое задание</h2>
      <p>
        Нужно снять 2 ролика — оба, по ТЗ на следующей вкладке — и опубликовать их в своём Instagram. У каждого есть
        референс: ролик нашего креатора, который уже залетел. Повторите подачу — тот же хук, темп и концовку. Текст можно своими словами.
      </p>
      <p>
        Монтировать вручную ничего не нужно: отправляете видео в @{APP_BOT}, бот сам вырежет паузы и оговорки и
        поставит субтитры. На тестовое — 3 бесплатных монтажа.
      </p>
      <p className="cr-hl">Ваш зритель — люди, которые снимают ролики сами: эксперты, блогеры, малый бизнес. Не монтажёры.</p>
      <div className="cr-links">
        <p className="cr-kicker">Полезные ссылки</p>
        <MontagesButton st={st} set={set} />
        <a className="cr-btn cr-btn--acc" href={'https://t.me/' + APP_BOT} target="_blank" rel="noopener noreferrer">Открыть @{APP_BOT}</a>
      </div>
      </section>
      <h3>Почему с нами удобно</h3>
      <ul className="cr-perks">
        {PERKS.map(([k, v]) => <li key={k} className="cr-card"><b>{k}</b><span>{v}</span></li>)}
      </ul>
      <h3>Монтаж для ваших роликов — за наш счёт</h3>
      <dl className="cr-card cr-rows">
        {BONUSES.map((b) => <div key={b.tag}><dt>{b.tag}</dt><dd><b>{b.num} {b.unit}.</b> {b.text}</dd></div>)}
      </dl>
      <h3>Вопросы</h3>
      <div className="cr-card cr-faq">
        {FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary>
          {typeof f.a === 'string' ? <p>{f.a}</p> : (
            <ul className="cr-vars">{f.a.map(([k, v]) => <li key={k}><b>{k}</b><span>{v}</span></li>)}</ul>
          )}
        </details>)}
      </div>
    </>
  );
}

/** Буфер обмена. Креаторы открывают страницу из Instagram и Telegram, а их встроенные браузеры могут запрещать
 *  `navigator.clipboard` — тогда старый способ через скрытое поле. false — не вышло ни так, ни так. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.readOnly = true;
    el.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(el);
    el.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* запрещено и так — скажем человеку на кнопке */
    }
    el.remove();
    return ok;
  }
}

function Copy({ text, label = 'Копировать' }: { text: string; label?: string }) {
  const [res, setRes] = useState<'' | 'ok' | 'fail'>('');
  return (
    <button
      className="cr-btn cr-btn--ghost cr-btn--sm"
      onClick={async () => {
        setRes((await copyText(text)) ? 'ok' : 'fail');
        setTimeout(() => setRes(''), 2500);
      }}
    >
      {res === 'ok' ? 'Скопировано ✓' : res === 'fail' ? 'Выделите текст вручную' : label}
    </button>
  );
}

function Scripts() {
  return (
    <>
      <h2>ТЗ: 2 ролика.</h2>
      <p className="cr-proof">Референсы — ролики наших креаторов, которые уже залетели. Подача проверена — повторяйте её.</p>
      <p>Снимите оба ролика и опубликуйте их в своём Instagram. На экране вы, монтаж делает бот.</p>
      {SCRIPTS.map((s) => (
        <section key={s.id} className="cr-script">
          <header>
            <span className="cr-tag">{s.format}</span>
            <h3>{s.title}</h3>
            <p>{s.idea}</p>
          </header>
          <div className="cr-script-body">
          <div className="cr-reels">
            {s.reels.map((r) => (
              <figure key={r.url + s.id} className="cr-reel">
                <iframe src={r.embed} title={`${s.title} — ${r.label}`} loading="lazy" allowFullScreen scrolling="no" />
                <figcaption><a href={r.url} target="_blank" rel="noopener noreferrer">{r.label} — открыть в Instagram ↗</a></figcaption>
              </figure>
            ))}
          </div>
          <div className="cr-do">
            <dl className="cr-dl">
              <dt>В кадре</dt><dd>{s.frame}</dd>
              <dt>Как снять</dt><dd>{s.howTo}</dd>
            </dl>
            <div className="cr-text">
              <div className="cr-text-head"><span><b>Описание к ролику</b> (это описание надо добавить под ваш ролик)</span><Copy text={s.caption} /></div>
              <p>{s.caption}</p>
            </div>
            <div className="cr-text">
              <div className="cr-text-head"><span><b>Текст для камеры</b> — скажите это своими словами, чтобы звучало натурально</span><Copy text={s.text} /></div>
              <p>{s.text}</p>
            </div>
          </div>
          </div>
        </section>
      ))}
    </>
  );
}

function Deadline({ st, set }: Bind) {
  const days = useMemo(() => {
    const out: Date[] = [];
    const d = new Date();
    for (let i = 0; i < 7; i++) out.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i));
    return out;
  }, []);
  return (
    <>
      <h2>Когда пришлёте ролики?</h2>
      <p>Выберите день — он будет висеть сверху страницы. Чем раньше сделаете ролики, тем лучше. Не успеваете — ничего страшного, просто пришлите позже.</p>
      <div className="cr-days">
        {days.map((d, i) => {
          const v = iso(d);
          return (
            <button key={v} className={'cr-day' + (st.deadline === v ? ' is-on' : '')} onClick={() => set({ deadline: v })}>
              <span>{i === 0 ? 'сегодня' : i === 1 ? 'завтра' : WEEK[d.getDay()]}</span>
              <b>{d.getDate()}</b>
              <span>{MONTHS[d.getMonth()].slice(0, 3)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function linkItems(links: State['links']) {
  return SCRIPTS.map((s) => {
    const raw = links[s.id] || '';
    const link = normalizeProfile(raw);
    return { s, raw, link, ok: INSTA_RE.test(link) };
  });
}
function checkLink(items: ReturnType<typeof linkItems>): string {
  return supportLink(linkMessage(items.map((x) => ({ title: x.s.title, link: x.link }))));
}

/** Финал: человек отправил ссылки в Telegram и вернулся на сайт. Нажал ли он там «Отправить», мы не знаем,
 *  поэтому внизу — та же ссылка на чат ещё раз. */
function Done({ st, set }: Bind) {
  return (
    <main className="cr-main">
      <section className="cr-hero cr-panel">
        <span className="cr-pill cr-pill--ok">Тестовое готово</span>
        <h1>Спасибо, вы молодец!</h1>
        <p className="cr-lead">В ближайшее время мы свяжемся с вами и добавим вас в рабочую группу.</p>
        <p className="cr-note">Обычно отвечаем в течение нескольких часов в рабочие дни — в чате @{SUPPORT_USER}.</p>
      </section>
      <p className="cr-note cr-mt">
        Не успели отправить сообщение?{' '}
        <a href={checkLink(linkItems(st.links))} target="_blank" rel="noopener noreferrer">Открыть чат ещё раз</a>
      </p>
      <button className="cr-link cr-mt" onClick={() => set({ view: 'guide', tab: 4 })}>Исправить ссылки</button>
    </main>
  );
}

function Submit({ st, set }: Bind) {
  const items = linkItems(st.links);
  const allOk = items.every((x) => x.ok);
  // ТЗ — два разных ролика: одна ссылка в обоих полях (в т. ч. с другим хвостом ?igsh=) не годится.
  const same = allOk && new Set(items.map((x) => reelId(x.link))).size < items.length;
  const ready = allOk && !same && st.own;
  const href = ready ? checkLink(items) : undefined;
  return (
    <>
      <h2>Отправьте оба ролика.</h2>
      <p>
        Опубликуйте оба ролика в своём Instagram (Reels, профиль должен быть открытым) и вставьте ссылки на сами ролики, не на
        профиль. Откроется чат @{SUPPORT_USER} с готовым сообщением — отправьте его.
      </p>
      {items.map(({ s, raw, ok }) => (
        <div key={s.id}>
          <label className="cr-field">
            <span>{s.title}</span>
            <input
              type="url"
              inputMode="url"
              placeholder="https://www.instagram.com/reel/…"
              value={raw}
              onChange={(e) => set({ links: { ...st.links, [s.id]: e.target.value } })}
            />
          </label>
          {raw && !ok && <p className="cr-err">Нужна ссылка на Reels в Instagram: instagram.com/reel/…</p>}
        </div>
      ))}
      {same && <p className="cr-err">Это один и тот же ролик. Нужны ссылки на два разных.</p>}
      <label className="cr-check">
        <input type="checkbox" checked={st.own} onChange={(e) => set({ own: e.target.checked })} />
        <span>Я снял(а) оба ролика сам(а) для этого задания — не старые и не чужие.</span>
      </label>
      {ready ? (
        <a className="cr-btn cr-btn--acc cr-mt" href={href} target="_blank" rel="noopener noreferrer" onClick={() => set({ view: 'done' })}>Отправить на проверку</a>
      ) : (
        <button className="cr-btn cr-btn--acc cr-mt" disabled>Отправить на проверку</button>
      )}
      <p className="cr-note cr-mt">Обычно отвечаем в течение нескольких часов в рабочие дни, в том же чате.</p>
    </>
  );
}
