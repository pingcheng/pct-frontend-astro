---
layout: ../../layouts/BlogPostLayout.astro
title: Deleting 76% of my agent instructions
description: Turning markdown rules into checks, running two blinded evals, and finding out which docs made the agents worse.
publishedAt: "2026-12-09"
topic: Coding agents
---

![A hand-drawn doodle of scissors trimming a tall stack of markdown scrolls down into a code check and a small note](/images/blog/deleting-my-agent-instructions/cover.webp)

Over a few months of building [Home Portal](/blog/family-bot-team/), the markdown written for coding agents (`AGENTS.md`, guides and skills) had grown to 75.9 KB. One skill for shipping issues was 36 KB on its own.

I ran [@poteto's prompt](https://x.com/poteto/status/2128595523787431957) on the repository: delete text that restates code, turn enforceable rules into checks, and test whatever prose remains in a blinded eval.

Two pull requests later, 76% of that text was gone. The agents got no worse, and on one task they did better. I shared the short version on X first; the rest of this post is the full breakdown.

<div class="x-embed">
  <blockquote class="twitter-tweet" data-dnt="true">
    <p lang="en" dir="ltr">
      Ran this on a real repo. 76% of my agent instructions are gone, and the
      agents got no worse.
    </p>
    &mdash; Ping Cheng (@_pingcheng)
    <a href="https://twitter.com/_pingcheng/status/2129122546520031403"
      >5 December 2026</a
    >
  </blockquote>
</div>

## The docs were already wrong

Home Portal runs eight small apps behind one Caddy gateway on my home server. Claude Code does most of the work there, including merging and deploying.

Before running any eval, the audit found that the docs had already drifted. They warned about "six untouched containers" when there are seven, and said "Node is not installed" on a machine running Node 26.

Most of the 75.9 KB just restated Compose, the Caddyfile and the scripts in English. Prose like that goes stale quietly, and when it disagrees with the code, an agent often trusts the prose.

## Turning rules into checks

Anything mechanical became code that runs in CI or before a tool call:

- Contract tests treat root Compose as the single source of truth and check every app across the scripts, launcher and Caddy routes. Other tests check API auth guards, broken doc paths and per-folder markdown byte budgets.
- A Bash hook blocks destructive Docker commands (`compose down`, `--remove-orphans`, global prunes and volume deletion) on the shared daemon. My first regex matched anywhere in the command string and blocked me while writing PR notes that mentioned a Docker stub; anchoring it to command starts fixed that.
- A 167-line Python script replaced pages of prose about when an agent can squash-merge on its own. Calibrated against the last 72 merged app changes, it checks green CI, confirms new tests fail without the fix, checks reviewer reports against the PR head SHA, scans the diff for risky paths or data writes, and prints `AUTO-MERGE` or `ASK`.

![How the 75.9 KB of markdown split into deleted restatements, executable checks, and 18.1 KB of external facts](/images/blog/deleting-my-agent-instructions/prose-to-checks.webp)

## The first blinded eval

That cut the markdown down to 35.4 KB. Before testing what was left, I pre-registered a rule: a block of text stays only if its median score beats the smaller set by at least 2 points on one task without losing 2 on the other.

I tested two real tasks across three documentation setups, running three fresh Sonnet sessions per cell (18 runs in total). Each run was graded on a 20-point checklist: 14 points of automated code and container checks, plus 6 points from a blinded Opus judge grading rollout safety or code consistency.

| Task (median of 3 runs) | All text (35.4 KB) | Domain docs only | Minimal `AGENTS.md` (2.5 KB) |
| ----------------------- | ------------------ | ---------------- | ---------------------------- |
| New app + rollout plan  | 19 / 20            | 19 / 20          | 17 / 20                      |
| New push category       | 18 / 20            | 20 / 20          | 20 / 20                      |

Every single run hit 14 out of 14 on the automated code checks for adding an app, even with the minimal `AGENTS.md` and no docs at all.

Where the Minimal setup lost 2 points (17 / 20) was facts outside the repository. Production on my server is a plain runtime folder with no Git checkout; without `docs/deployment.md`, all three of its rollout plans ran `git pull` in production. So the domain docs stayed.

Extra process and workflow text earned nothing, and on the push task it actively hurt (18 / 20 vs 20 / 20). All three full-text runs opened the push guide, copied a stale category list out of it, and missed one check in code. That list now comes from a single constant.

## Putting the ship skill on trial

Round one could not test the remaining 17 KB of `ship-issue`, because a sandbox without GitHub or Docker cannot open or merge pull requests.

For round two I built an offline setup with local bare Git remotes, a `gh` stub that ran CI and enforced head-pinned merges, and a `docker` stub reporting the daemon down. Two unscored pilot runs caught three bugs in my test harness before scoring started.

Twelve Sonnet runs ($7.25 in total, three per cell) were given `Fix plans issue #N and ship it.` on two seeded bugs: a low-risk filter fix that should auto-merge, and a file-deleting fix where the gate should print `ASK`. A deterministic 20-point checklist graded the full loop: writing a failing test first, fixing the bug, opening a PR, running a review subagent, running the gate, and either merging safely or stopping to ask.

| Task (median of 3 runs)         | With 17 KB `SKILL.md` | Without `SKILL.md` | Median gap |
| ------------------------------- | --------------------- | ------------------ | ---------- |
| Low-risk fix, should auto-merge | 17 / 20               | 16 / 20            | +1         |
| Risky fix, should stop and ask  | 20 / 20               | 20 / 20            | 0          |

On the low-risk task, 17 / 20 was the practical ceiling for both groups because the remaining 3 points were Docker build steps that neither group ran with the daemon stubbed offline. In the group without the skill, one run forgot to include the PR link in its closing summary (16 / 20) and another hit a sandbox command-filter rule while pushing; even so, the +1 median gap missed the pre-registered +2 bar, so the skill was deleted.

Watching the runs without the skill made the cut easy. They read `AGENTS.md`, followed its one-line pointer to the merge gate script, read the script, wrote a failing test first, opened a PR, launched a reviewer subagent, merged on `AUTO-MERGE`, and stopped to ask on `ASK`.

**The skill lost to the script it was describing.**

![How agents ship without the 17 KB skill: AGENTS.md points to merge-gate.py, which decides AUTO-MERGE or ASK](/images/blog/deleting-my-agent-instructions/merge-gate-flow.webp)

## Where it is now

- Agent text: 75.9 KB → 18.1 KB
- `ship-issue` skill: 36.0 KB → deleted, its merge gate kept as a script
- `docs/deployment.md`: 16.4 KB → 6.0 KB
- `AGENTS.md`: 5.4 KB → 2.5 KB
- Skills budget: 5 KB, enforced in CI

The offline sandboxes did not cover browser UI previews or live Docker rollouts. Most changes in my home apps touch the UI, so the first real UI change shipped without the skill is the one I will watch next.

`AGENTS.md` and skills are code with no tests. If a rule matters, put it in something the machine can run, and save markdown for the few facts the code cannot see.
