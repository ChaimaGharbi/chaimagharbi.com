---
title: Paris Transit Reliability
summary: I record the whole Paris transit network every 2 minutes, since October 2026.
stat: "99.2%"
statLabel: of snapshots captured
tools: [python, duckdb, parquet, oracle cloud]
order: 1
repo: https://github.com/ChaimaGharbi/paris-transit-reliability
---

I wanted to know how reliable public transport in Paris really is. Île-de-France Mobilités publishes, in real time, when every bus, metro and train is expected at its next stops. So every 2 minutes I download the whole network, and I turn it into delays and cancellations per line and per hour.

Everything runs on one free server (Oracle Cloud, 2 cores, 12 GB of RAM), and nobody has to watch it.

![Worst lines by p90 delay, Nov 24 to 26](/images/transit-top15-p90.png)

*p90 means 1 call in 10 is later than this. Before putting this chart here I checked the worst line, because 33 minutes looked too big to be true. The late calls come from a lot of different buses, there is no jump at exactly 60 minutes (that would be a time zone bug), and the predictions were fresh. So the delays are real.*

## How it works

There are 4 small jobs. Cron starts them, and each one finds by itself what is left to do, so if a run is missed the next one catches up.

| Job | When | What it does |
|---|---|---|
| poller | every 2 min | downloads the full snapshot and saves it exactly as it came |
| silver | every hour | keeps only the last known state of each stop call, so 3.2 million observations an hour become 205,000 rows |
| gold | every hour | one row per line and per Paris hour, with calls, cancellations, median and p90 delay |
| archive | every night | packs raw hours older than 7 days into compressed archives, checks every file, and only then deletes the raw |

## Numbers

| | |
|---|---|
| snapshots captured since Nov 14 | **99.2%**, 13,014 runs, 0 crashes |
| one snapshot | about 15,000 journeys and 180,000 stop calls |
| archives | **11.5%** of the original size, every file checked with SHA-256 before deleting anything |
| one day of gold | about 1,900 lines, built in less than a second |

## What went wrong

**The provider went down twice**, on Dec 1 and 2. My retries saved 50 runs, but 90 runs still failed after 3 attempts. Retrying while the server is down only wastes requests, so the next thing I want to add is a way to stop retrying until it's back (it's called a circuit breaker).

![Failed runs per hour during the first outages](/images/transit-outage.png)

**The provider changed its format and didn't say anything.** I only noticed because my disk grew 4 GB in 2 days. Each snapshot was 39% bigger, because there's now a new list with the stops a bus already passed, and the time it actually left. My pipeline wasn't affected. And honestly it's good news, because those actual times are exactly what I need to train a delay prediction model later.

## Decisions

I write down every important decision in a short record: the options I compared, what I measured, and what would make me change my mind. There are 7 for now, [they're in the repo](https://github.com/ChaimaGharbi/paris-transit-reliability/tree/main/docs/adr).

## Next

Real line names from the timetable data, then automatic checks on the data quality. After that, **delay prediction** trained on the actual times, and **streaming**, so the predictions happen as each snapshot arrives.
