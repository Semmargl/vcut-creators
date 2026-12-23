// Общий каркас: заголовок вкладки, описание для поиска, шрифты и стили.
import type { Metadata, Viewport } from 'next';
import '@/styles/fonts.css';
import '@/styles/creators.css';

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a0a09' };
export const metadata: Metadata = {
  title: 'Креаторы V CUT — набор',
  description:
    'Снимайте ролики про V CUT: 60 ₽ за 1 000 просмотров, 50 ₽ за приведённого или 15 % с покупок. Анкета — 2 минуты, сценарии с референсами — на сайте, 3 бесплатных монтажа — в Telegram.',
  robots: 'index, follow',
};

export default function CreatorsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="cr-body">{children}</body>
    </html>
  );
}
