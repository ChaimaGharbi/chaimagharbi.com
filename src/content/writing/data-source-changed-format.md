---
title: My data source changed its format and didn't tell anyone
date: 2026-12-04
description: My disk grew too fast, and that's how I found out my data provider changed what it sends. And why my pipeline didn't break.
tags: [data engineering, paris transit]
draft: true
---

Every 2 minutes I record the whole Paris transit network in real time. On December 4 I did my usual morning checks, and one number didn't make sense: the disk grew 4 GB in 2 days. Normally it grows about 0.5 GB a day.

## Where did it come from?

With `du` I saw that each day of raw data went from about 2.8 GB to **5.1 GB**, starting December 2. So two options: either my poller was writing twice as many files, or each file got bigger.

| Same hour, 08 UTC | Nov 30 | Dec 3 |
|---|---|---|
| files | 60 | 60 |
| journeys in one snapshot | 16,014 | 15,500 |
| stop calls in one snapshot | 159,014 | 181,428 |
| one snapshot (JSON) | 63.6 MB | 88.1 MB |

Same number of files, almost the same number of buses, but every snapshot is 39% bigger. It started at 07:00 UTC on December 2, right after the provider's outage that morning. So they probably deployed something.

## What changed

I compared the field names in two snapshots, before and after. The important new one is `RecordedCalls`: the stops a bus **already passed**, with the time it **actually** left. Before, once a bus passed a stop, that stop just disappeared from the feed. Now it moves to this second list.

## Why nothing broke

My cleaning step only reads the stops that are still ahead (`EstimatedCalls`), and keeps the last prediction for each stop. So I checked the shares of measured, cancelled and unreported calls before and after, and they stayed the same.

## What I decided

I keep measuring the delay the same way for every day, so November and December stay comparable. The actual times go next to it, not instead of it. They'll tell me how good the last predictions were, and they're exactly the right answers a delay prediction model can learn from.

What I learned: a provider can change what it sends whenever it wants. This time `df` caught it, but next time it should be an automatic check.
