---
title: My data source changed its format and didn't tell anyone
date: 2026-12-04
description: My disk grew too fast, and that's how I found out my data provider changed what it sends. And why my pipeline didn't break.
tags: [data engineering, paris transit]
draft: false
---

Every 2 minutes I record the whole Paris transit network in real time, from [PRIM](https://prim.iledefrance-mobilites.fr/en/apis/idfm-ivtr-requete_globale), the open data portal of Île-de-France Mobilités. On December 4 I did my usual morning checks, and one number didn't make sense: the disk grew 4 GB in 2 days. Normally it grows about 0.5 GB a day.

## Where did it come from?

With `du` (a command that shows how much space each folder takes) I saw that each day of raw data went from about 2.8 GB to **5.1 GB**, starting December 2.

<svg class="diagram" viewBox="0 0 620 224" role="img" aria-label="Raw data per day: about 2.8 GB on weekdays, less on the weekend, then 5.1 GB on December 2 and 3">
  <line x1="52" y1="174" x2="592" y2="174" stroke="var(--line)"/>
  <text class="small" x="46" y="178" text-anchor="end">0 GB</text>
  <line x1="52" y1="149" x2="592" y2="149" stroke="var(--line)"/>
  <text class="small" x="46" y="153" text-anchor="end">1 GB</text>
  <line x1="52" y1="124" x2="592" y2="124" stroke="var(--line)"/>
  <text class="small" x="46" y="128" text-anchor="end">2 GB</text>
  <line x1="52" y1="99" x2="592" y2="99" stroke="var(--line)"/>
  <text class="small" x="46" y="103" text-anchor="end">3 GB</text>
  <line x1="52" y1="74" x2="592" y2="74" stroke="var(--line)"/>
  <text class="small" x="46" y="78" text-anchor="end">4 GB</text>
  <line x1="52" y1="49" x2="592" y2="49" stroke="var(--line)"/>
  <text class="small" x="46" y="53" text-anchor="end">5 GB</text>
  <rect class="c-part" x="74" y="101.5" width="48" height="72.5" rx="3"/>
  <text class="small" x="98" y="94" text-anchor="middle">2.9</text>
  <text class="small" x="98" y="194" text-anchor="middle">Nov 27</text>
  <rect class="c-part" x="150" y="124.0" width="48" height="50.0" rx="3"/>
  <text class="small" x="174" y="117" text-anchor="middle">2.0</text>
  <text class="small" x="174" y="194" text-anchor="middle">Nov 28</text>
  <rect class="c-part" x="226" y="139.0" width="48" height="35.0" rx="3"/>
  <text class="small" x="250" y="132" text-anchor="middle">1.4</text>
  <text class="small" x="250" y="194" text-anchor="middle">Nov 29</text>
  <rect class="c-part" x="302" y="101.5" width="48" height="72.5" rx="3"/>
  <text class="small" x="326" y="94" text-anchor="middle">2.9</text>
  <text class="small" x="326" y="194" text-anchor="middle">Nov 30</text>
  <rect class="c-part" x="378" y="104.0" width="48" height="70.0" rx="3"/>
  <text class="small" x="402" y="97" text-anchor="middle">2.8</text>
  <text class="small" x="402" y="194" text-anchor="middle">Dec 1</text>
  <rect class="c-comp" x="454" y="46.5" width="48" height="127.5" rx="3"/>
  <text class="small" x="478" y="40" text-anchor="middle">5.1</text>
  <text class="small" x="478" y="194" text-anchor="middle">Dec 2</text>
  <rect class="c-comp" x="530" y="46.5" width="48" height="127.5" rx="3"/>
  <text class="small" x="554" y="40" text-anchor="middle">5.1</text>
  <text class="small" x="554" y="194" text-anchor="middle">Dec 3</text>
  <text class="small" x="202" y="212" text-anchor="middle">weekend</text>
</svg>
<p class="figcap">Raw data stored per day. The weekend is always lower, but December 2 and 3 are almost double a normal weekday.</p>

So two options: either my poller was writing twice as many files, or each file got bigger.

| Same hour, 08 UTC | Nov 30 | Dec 3 |
|---|---|---|
| files | 60 | 60 |
| journeys in one snapshot | 16,014 | 15,500 |
| stop calls in one snapshot | 159,014 | 181,428 |
| one snapshot (JSON) | 63.6 MB | 88.1 MB |

Same number of files, almost the same number of buses, but every snapshot is 39% bigger. It started at 07:00 UTC on December 2, right after the provider's outage that morning. So they probably deployed something.

## What changed

I compared the field names in two snapshots, before and after. There's one new list, `RecordedCalls`: the stops a bus **already passed**, with the time it **actually** left.

But that list is small. The real difference is in the old list, `EstimatedCalls`, which I thought only held stops still ahead. So I measured how far each call is from the moment of the snapshot:

| Snapshot at 08 UTC | Nov 30 | Dec 3 |
|---|---|---|
| calls in `EstimatedCalls` | 159,014 | 177,368 |
| already in the past | 25,782 (16%) | 79,080 (45%) |
| more than 30 min in the past | 7,850 | 36,234 |
| the oldest 1% | 1 hour ago | 24 hours ago |
| calls in `RecordedCalls` | none | 4,060 |

So even before, passed stops didn't really disappear. Since December 2, almost half the snapshot is stops that already happened, some from the day before. That's where the extra size comes from.

PRIM did update its docs on December 1, the day before. They say the answer covers stops from 30 minutes before the request. That matches neither day, and they never mention `RecordedCalls`. So nothing announced it, and the docs don't describe it either.

## Why nothing broke

My cleaning step keeps the last observation of each stop call. A stop that shows up again an hour later just repeats a state I already have, and calls from the day before are dropped because each call belongs to the day of its planned time. So I checked the shares of measured, cancelled and unreported calls before and after, and they stayed the same.

## What I decided

I keep measuring the delay the same way for every day, so November and December stay comparable. The actual times go next to it, not instead of it. They'll tell me how good the last predictions were, and they're exactly the right answers a delay prediction model can learn from.

What I learned: a provider can change what it sends whenever it wants. This time `df` (the command that shows how full the disk is) caught it, but next time it should be an automatic check.

## Sources

- [PRIM: real-time timetables for all lines (estimated-timetable)](https://prim.iledefrance-mobilites.fr/en/apis/idfm-ivtr-requete_globale), the API I record from
- [PRIM docs: description of the service](https://prim.iledefrance-mobilites.fr/fr/aide-et-contact/documentation/prise-en-main-des-api/prise-en-main-des-api-prochains-passages/description-du-service), updated December 1
- [PRIM docs: the time window of the answer](https://prim.iledefrance-mobilites.fr/fr/aide-et-contact/documentation/prise-en-main-des-api/prise-en-main-des-api-prochains-passages/focus-sur-les-requetes-globale-et-unitaire), updated December 1
- [PRIM: state of the APIs](https://prim.iledefrance-mobilites.fr/en/etat-des-api), where outages show up
- [Transit data standards portal](https://normes.transport.data.gouv.fr/), for the SIRI format behind `EstimatedCalls` and `RecordedCalls`
