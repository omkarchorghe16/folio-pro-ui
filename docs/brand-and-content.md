# Brand and content

What Folio Pro says about itself, in one place, so the sign in page, the About page, the app store listings and anything
written later all tell the same story. The text the app shows is in `src/app/core/site/site-info.ts` (`BRAND` for the
sign in and About copy, `SITE_INFO` for the About and legal pages). Change it there and both pages follow. The company
phone, email, address and store links are not here: the admin edits them on **Admin > Website details**.

## Position

**Folio Pro is AI research for long-term investors in stocks and ETFs (US and India).**

Most investing apps are built around prices and trading: a ticker, a chart, a buy button. Folio Pro is built around
*understanding*: what the business does, whether the numbers are healthy, and what could go wrong, written in plain
words, and kept next to the portfolio you are building over years.

| Most market apps | Folio Pro |
|---|---|
| Live prices, trading, alerts | Understanding a company, fund or sector before buying |
| Numbers and charts | Numbers and what they mean, written by AI |
| Built for the next trade | Built for the next ten years |

## The copy (as shown today)

- **Headline:** AI research for long-term investors.
- **Intro:** Understand a stock, ETF or sector before you buy it. Folio Pro reads the fundamentals, explains them in plain
  words, and keeps your long-term portfolio beside the research.
- **AI analysis in plain words:** Gemini, with Groq as a backup, writes an analysis of every stock, ETF, sector, fund and
  coin. It is saved, so you read it once and come back to it.
- **Fundamentals first:** Screen by P/E, ROE, debt, dividend yield, growth and margins, then read what the numbers mean.
- **Built for the long term:** Monthly portfolio value, sector allocation and watchlists for the US and India. No
  day-trading ticker, no noise.
- **A research aid, not advice:** Folio Pro explains and you decide. Analyses are written by AI and can be wrong, so
  check them against the source.
- **Tagline** (browser tab description, About page): AI research for long-term investors in stocks and ETFs, US and India.

Other short lines that fit, if one is needed (app store subtitle, social post):

- "Know what you own. Know why." 
- "Research that thinks in years."
- "The analyst that reads the numbers for you."

## Say only what is true today

| Fine to say | Not yet (see `docs/long-term-todo.md`) |
|---|---|
| AI analysis of stocks, ETFs, sectors, funds, coins and IPOs | Technical indicators such as RSI, moving averages, support and resistance (today: a trend and a 52-week range column only) |
| Screening by fundamentals | Price alerts, daily summary, market digest by email or push |
| Portfolio by month, sector allocation, watchlists, US and India | Two-factor sign in |
| Light and dark theme, date and number format, your data as a download | Real-time quotes (prices come from providers and can be delayed) |

Never write "advice", "recommendation", "guaranteed" or a return figure. Every page that shows AI text keeps the
disclaimer one click away (footer, About).

## Look and feel

- Dark charcoal by default, light as a choice; blue for actions, warm yellow for the highlighted page, green and red only
  for gains and losses. Colors are variables in `src/styles/_theme.scss`.
- The sign in page shows an **illustration** of an analysis card (a line, three ratings, a summary), labelled
  "Illustration". It carries no real company or number on purpose.

## Images and assets worth making next

1. **A real screenshot of a stock analysis**, once a good example exists, in both themes. It replaces the illustration on
   the sign in page and goes on the About page and the store listings.
2. **Store listing screenshots** (Android and iOS): Dashboard, Stock analysis, Sectors, Watchlist. Use the same headline.
3. **A share image** (1200 x 630) with the headline and the logo, for links shared in chats and social posts.
4. **A simple three-step graphic** for the About page: Search a stock, Read the analysis, Track it for years.

## Reusing the copy

App Store and Google Play listings, the website, and any email use the headline, intro and the four points above. Keep the
"not advice" point in every one of them. QR codes on the About page come from the store links the admin saves.
