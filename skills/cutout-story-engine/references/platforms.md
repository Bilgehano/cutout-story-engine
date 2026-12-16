# Platforms: reading TikTok and Instagram results

`/results` reads this file. TikTok and Instagram rank short videos differently and report different numbers, so they are never averaged together: every diagnosis names its platform. Researched December 2026. Platforms change their apps, so re-check definitions when a screen looks different.

## 1. Evidence ladder: trust the higher rung

Every finding is tagged with its rung. When two disagree, the higher rung wins.

| Rung | Evidence | Example |
| --- | --- | --- |
| A | Platform analytics of our own episodes, compared at the same age after posting | TikTok Studio retention curve of episode 3 vs episode 2 at 72 h |
| B | Our own measurements of videos | `npm run benchmark`: cuts, brightness, exact speech share |
| C | Public counts of peer videos in the same genre and language, picked by the creator | views, likes, comments, shares and saves under 5 German animated horror shorts |
| D | Third-party benchmark studies | Socialinsider skip rates, engagement medians |
| E | Model opinions | Gemini scores and estimates |

**What our own analyses proved:**

- **Scene detection misses cuts in dark, similar shots.** It found 14 cuts where the episode data had 22.
- **Gemini is generous to our own video.** It gave 8-9/10 to a pilot that flopped, and its speech-share and words-per-second figures are estimates. Use it to find moments, never to grade.
- **Length did not separate hits from flops.** The viral references ran 40, 83 and 91 s. What failed was seconds without new information:
  - 67% speech;
  - 18.5 s of gaps;
  - captions on screen 29% of the time;
  - brightness 52 against the references' 79-115.

  After the rewrite, the same measurement showed brightness 92 and a cut rate of 3.0 per 10 s.
- **Creator corrections were right every time they were concrete,** for example "these are not rules" and "that line spoils the twist". They now live in the playbook.

## 2. TikTok

**How it ranks.** TikTok has not documented its For You ranking beyond its 2020 explainer.

- **Consistently reported:** watch time and completion count most, followed by shares, rewatches, saves and comments; finishing a longer video is a stronger signal than a like.
- **US feed:** in 2026 it runs on a separately retrained model. The signals are reported unchanged, and Germany uses the global system.
- **Not verified:** claims that comments now outweigh likes, or that transcripts drive relevance.

**Where the numbers are** (TikTok Studio, per video):

- views;
- average watch time;
- watched full video %;
- the retention curve;
- new viewers;
- traffic sources (For You, search, profile, following);
- likes, comments, shares, saves, follows.

Ad-side reports use 2-second and 6-second plays; Studio shows the curve.

**Creator Rewards (Germany is eligible).** Rules as reported by several guides; confirm them in TikTok Studio:

- the video must be original, longer than 60 s, not a duet or stitch, with at least 1,000 For You views;
- the account needs 10,000+ followers and 100,000+ views in 30 days;
- a qualified view is roughly a unique For You view of 5 s or more;
- reported German RPM is about 0.5-0.6 per 1,000 qualified views, a rung D figure.

Episodes of 60-95 s therefore qualify, and the first 5 s decide which views count.

**Provisional ranges** (rung D; replace with your own median after five episodes):

| Measure | Typical | Strong | Notes |
| --- | --- | --- | --- |
| Watched full video, 60 s+ | 25-40% | 50%+ | completion falls with length: about 55% at 30 s, 38% at 60 s, 28% at 90 s (modelled) |
| Shares per view | 0.15-0.3% | 0.5%+ | near zero under 700 views; shares follow reach |
| Comments per view | 0.05-0.15% | 0.3%+ | A/B endings should push this up |
| Likes per view | about 4.5% | 7%+ | engagement per view runs about 7% for 1k-10k-follower accounts and about 11% for 1M+ |
| Saves per view | about 0.35% | | |

**TikTok levers:**

- The first 2 seconds are the hook. A steep drop there means the opening frame failed; a slow slide across the whole curve means the middle sags.
- The caption and on-screen title carry search words in the episode language. A search view needs about 30 s watched to count for rewards, so name the topic plainly ("Nachbar", "Horror", "Was würdest du tun?").
- Put every episode in a series playlist and name it "Folge N" in the caption after the hook. Part 2 typically gets a fraction of part 1's views, so every episode must stand alone.
- Pin the A/B question as the first comment. Answer early comments; a creator reply to a comment can open the next episode's hook.

## 3. Instagram

**How it ranks.** Mosseri's own words (January 2025, still the anchor):

- **Watch time, likes and sends** are the main Reels signals.
- **Three numbers to watch:** average watch time, likes per reach and sends per reach.
- **Likes matter slightly more with followers; sends with non-followers.**
- **Reels up to 3 minutes** are eligible for recommendation to non-followers.
- **Originality (April 2026):** accounts that mostly post others' content lose recommendations. A visible watermark from another app (a TikTok logo) marks a post as not original.
- **Not confirmed:** the "sends count 3-5x likes" multiplier is unverified.

**Where the numbers are** (Reel insights):

- views (every play or replay);
- reach (accounts);
- average watch time (total watch time / initial plays, so loops can push it past the length);
- skip rate (share of plays swiped away in the first 3 s, shown since August 2025);
- the retention curve;
- likes, comments, shares, saves;
- follows;
- followers vs non-followers.

Data can lag up to 48 h.

**Provisional ranges** (rung D, from business accounts, not entertainment):

| Measure | Typical | Notes |
| --- | --- | --- |
| Skip rate (3 s) | about 60-66% | falls slightly with account size; one vendor's "under 20% is strong" has no method behind it |
| Reach as a share of followers | about 10% at 1-5k followers, about 5% at 100k-1M | an entertainment Reel that travels reaches mostly non-followers |
| Engagement per follower | about 0.3-0.5% | compare likes and sends per reach instead |

**Instagram levers:**

- Upload the clean render (`out/episode-N/episode_N.mp4`), never a TikTok download with its watermark.
- Test a variant hook as a Trial Reel (shown to non-followers first) before the main post.
- The cover is the grid thumbnail (`cover.png`).
- The first 3 seconds decide skip rate: open on the face and the spoken hook.
- Ask for sends in the story itself ("Schick das jemandem, der nachts nie aufmacht"), not with a generic call to action.

## 4. A genre baseline instead of generic numbers

Generic benchmarks mix brands, dancers and tutorials. Build the real baseline from the creator's own genre:

1. **Peers (rung C).** The creator names 5-10 recent videos from comparable accounts: same language, an animated or narrated story, a similar follower size. Record their public counts in `research/peers.json`: platform, URL, followers, views, likes, comments, shares, saves where shown, length, posting date and the date measured. The per-view ratios of these videos are the genre baseline for both platforms. Note how old each video was when measured.
2. **Own median (rung A).** After five episodes, our own median per platform replaces every rung D range. Each new episode is compared with that median and with the previous episode.
3. **Same age.** Compare episodes at the same hours after posting (24 h, 72 h, 7 days). An episode measured at 7 days always looks better than one at 24 h.

## 5. Diagnosis: symptom, cause, fix for `/create`

Read the retention curve first, then the ratios. Each fix names the playbook rule it applies.

| Symptom (platform) | Likely cause | Fix in the next `/create` |
| --- | --- | --- |
| Steep drop before 2 s (TikTok), or skip rate above our median (Instagram) | The first frame does not read: dark, wide or no face, no spoken promise, no movement | Close-up face plus title plus spoken hook within 0.5 s; an everyday threat in the first sentence (playbook sections 2 and 12) |
| Holds 3 s, then falls through 5-10 s | The premise is unclear, or a black card or recap comes too early | Narrator says the premise by 5 s; no time card before it (playbook section 2) |
| Even slide through the middle | Seconds without new information, a repeated tactic, long shots | Evidence every 4-5 s, cuts every 1.5-3 s, merge repeated pleas (`screenwriting.md` section 3, playbook section 12) |
| Drop at one timestamp | Something specific there: a long dark shot, a quiet line, an unclear sound | Check that second with `/review` and Gemini; fix the beat |
| Good watch time, low shares or sends | Nothing to pass on: the twist is spoiled or the ending is safe | Protect the twist; an A/B choice where both options cost; a line that names who to send it to (`screenwriting.md` section 5) |
| Many views, few comments | The A/B question is obvious or missing | Equally tempting options; pin the question (playbook section 10) |
| Good per-view ratios, low views | Distribution, not the story | Posting time, search words, Trial Reels, playlist; do not rewrite the format on this alone |
| Next episode falls far below the last | It leans on earlier episodes | A stranger-proof hook and the premise in 5 s; a recap only as one line (playbook sections 2 and 11) |
| Instagram far below TikTok, same video | A watermark or reuse signal, or the cover and first frame | Clean upload, a Reel-specific cover, a Trial Reel test |

## Sources

- **TikTok ranking:** [Keywords Everywhere, documented vs claimed (2026)](https://keywordseverywhere.com/news/social-algorithm-updates/tiktok-algorithm/), [PostEverywhere](https://posteverywhere.ai/blog/how-the-tiktok-algorithm-works), [Thothium, US rebuild](https://thothium.com/blog/tiktok-oracle-algorithm-rebuild-2026).
- **Completion and length:** [TT Calculator (modelled)](https://ttcalculator.net/learn/completion-rate-by-video-length/), [Wavevision](https://www.wavevision.io/blog/average-watch-time-benchmarks-for-short-form-video), [PostEverywhere KPIs](https://posteverywhere.ai/blog/tiktok-metrics-kpis).
- **TikTok ratios:**
  - [Revid, 502K videos](https://www.revid.ai/case-studies/tiktok-engagement-benchmarks)
  - [SociaVault, 6,600 videos](https://sociavault.com/blog/tiktok-benchmarks-2026)
  - [Creafico, 24,373 videos](https://www.creafico.com/research/tiktok-benchmark-2026)
  - [SociaVault, engagement by tier](https://sociavault.com/blog/good-engagement-rate-tiktok)
  - [ClickAnalytic, Germany](https://www.clickanalytic.com/creator-economy-report/germany/)
- **Creator Rewards:** [TokConnect](https://tokconnect.com/guides/tiktok-creator-rewards-program/), [Fluxnote, Germany](https://fluxnote.io/guides/tiktok-pay-germany-1-million-views).
- **Instagram:**
  - [Dataslayer, Mosseri signals](https://www.dataslayer.ai/blog/instagram-algorithm-2025-complete-guide-for-marketers)
  - [Instagram creators blog, 3-minute Reels](https://creators.instagram.com/blog/the-latest-with-instagram?)
  - [PetaPixel, originality (April 2026)](https://petapixel.com/2026/04/30/new-instagram-policies-target-reposted-content/)
  - [Socialinsider Reels statistics](https://www.socialinsider.io/blog/instagram-reels-statistics/)
  - [Socialinsider benchmarks](https://www.socialinsider.io/social-media-benchmarks/instagram)
  - [Metricool, skip rate and retention](https://metricool.com/instagram-reel-analytics/)
- **Retention curves:** [Owlstat](https://owlstat.io/blog/tiktok-analytics-guide/), [TryGoViral](https://trygoviral.com/tiktok-video-retention).
