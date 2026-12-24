# Your real problem isn't "we need SES". It's that you can't see where your email fails.

You run BullMQ queues, workers, and your own SMTP server that is often down. Today, a "completed" job only proves your own server took the mail. Until you know *which* of the five failure points below is hurting you, any fix, SES included, is a guess.

#### A. Worker can't reach your SMTP

Errors like ECONNREFUSED or ETIMEDOUT in the worker. Jobs fail and retry.

#### Where you'd see it

Worker logs, BullMQ failed jobs

#### Does an SES fallback fix it?

Yes. This is the one case a fallback cleanly fixes.

Click a yellow letter. Assumptions throughout: about 10k emails a week, region Mumbai (ap-south-1), Node with BullMQ and probably Nodemailer. Correct me if any are wrong.

[1 Foundation](#foundation) [2 The problem](#problem) [3 Diagnose](#diagnose) [4 Reliability](#reliable) [5 SES](#ses) [6 Events and SNS](#events) [7 "Delivered"](#delivered) [8 Architecture](#arch) [9 Cost](#cost) [10 Failure table](#failures) [11 What changed](#changed) [12 Test yourself](#test) [Next steps](#next)

## 1. Foundation: email is a chain of custody

Everything else in this guide follows from this one idea.

Each hop says "I accept responsibility" (an SMTP `250` reply) and passes the mail on. No hop sees the whole journey. You only learn what happened later, and only if a later hop reports back.

One password reset, step by step · time runs downwards; dashed arrows are replies

### The terms, in plain words

- **SMTP**: the conversation two mail servers have to hand over one message.
- **MTA** (mail transfer agent): a program that receives mail and passes it on. Postfix, Exim, your server, and SES are all MTAs.
- **MX record**: a DNS entry naming which server accepts mail for a domain. For gmail.com it points to Google's servers.
- **Queue**: an MTA's waiting room on disk. Mail sits here until the next hop accepts it.
- **4xx reply**: "not now, try later" (temporary). **5xx reply**: "no, never" (permanent).
- **Bounce**: a report that delivery failed. Hard bounce = permanent; soft bounce = temporary, still being retried.
- **DSN** (delivery status notification): the bounce email an MTA sends back to the return address.

### The DNS records that prove who you are

- **SPF**: a TXT record listing which servers may send mail for your domain.
- **DKIM**: a signature added to each email. The receiver checks it with a public key published in your DNS.
- **DMARC**: a TXT record telling receivers what to do when SPF or DKIM fail, and requiring that the passing domain *matches* the From address (this is called alignment).
- **PTR** (reverse DNS): maps your server's IP address back to a hostname. Your hosting provider sets it.

### What the handoff actually looks like

Your server talking to Gmail for one password reset (C is your server, S is Gmail):

```
S: 220 mx.google.com ESMTP
C: EHLO mail.yourdomain.com
S: 250-mx.google.com at your service
C: STARTTLS          (switch to encryption)
C: MAIL FROM:<bounces@yourdomain.com>
S: 250 OK
C: RCPT TO:<riya@gmail.com>
S: 250 OK            (or 550 5.1.1: no such user)
C: DATA
S: 354 Go ahead
C: ...headers, body...
C: .
S: 250 2.0.0 OK      <- custody passes to Gmail
C: QUIT
```

The exact same conversation happens one hop earlier, between your **worker** and **your SMTP server**. That earlier `250 OK` is the moment your BullMQ job turns **completed**.

### So what does "completed" prove?

Only that your own server took custody. Not that the mail left it, not that Gmail accepted it, not that it reached the inbox.

## 2. The actual problem: "down" is five different failures

You've been treating "my SMTP is down" as one thing. It is at least five things, and a fallback fixes only some of them.

| Point | What fails | What you would see | Where you'd see it | Does an SES fallback fix it? |
| --- | --- | --- | --- | --- |
| A | **Worker can't reach your SMTP** | Errors like ECONNREFUSED or ETIMEDOUT in the worker. Jobs fail and retry. | Worker logs, BullMQ failed jobs | Yes Yes. This is the one case a fallback cleanly fixes. |
| B | **Your SMTP accepts, then mail gets stuck** | Jobs show completed, but mail sits in the server's queue. The process crashed, the disk is full, or it can't open outbound connections. | postqueue -p, mail.log, server health | Partly Not automatically. The worker never sees an error, so it never switches. |
| C | **Receivers defer or reject your server** | mail.log shows status=deferred with 421 or 4.7.x codes, or bounces. Missing PTR, no TLS, failing SPF or DKIM, poor reputation, or port 25 blocked by your host. | mail.log, bounce emails, Postmaster Tools | Partly Partly. SES has its own IPs, but your domain's DNS must be right for SES too. |
| D | **Accepted, but placed in spam** | No error anywhere. Users say "I never got it", or find it in spam. | User reports, Postmaster Tools spam rate, DMARC reports | No Rarely. Spam placement mostly follows your domain, content and authentication. |
| E | **The job itself goes wrong** | Duplicate emails, jobs lost when Redis restarts, or a reset email delivered after the code expired. | BullMQ metrics, your emails table | No No. This is your application's logic, whichever sender you use. |

**The key insight:** only failure **A** is visible to your worker as an error. Failures **B** and **C** happen *after* the job says completed, so a simple "if SMTP errors, use SES" rule would never trigger for them. Those are probably the cases where users say "I never got the email".

## 3. Diagnose your own system

Run these checks, ideally during or right after the next outage. Pick what you observe below to see the diagnosis and the fix.

### Step 1: make the worker record *why* it failed

If your worker logs only "failed", you're blind. With Nodemailer, the error carries the answer:

```
worker.on('failed', (job, err) => {
  logger.error({
    jobId: job?.id,
    code: err.code,                 // ECONNECTION, ETIMEDOUT, ESOCKET, EAUTH
    responseCode: err.responseCode, // 421, 450, 451, 550 ...
    response: err.response,         // the server's full text reply
    command: err.command,           // which SMTP step failed
  }, 'email send failed');
});
```

### Step 2: look inside your SMTP server

Assuming Postfix (tell me if it's something else):

```
# Is it running, and why did it last stop?
systemctl status postfix
journalctl -u postfix --since "2 days ago" | tail -100

# Did the machine run out of memory or disk?
dmesg -T | grep -i -E "oom|killed process"
df -h /var/spool/postfix

# How many mails are stuck, and why?
postqueue -p | tail -5           # queue summary
grep "status=deferred" /var/log/mail.log | tail -20
grep "status=bounced"  /var/log/mail.log | tail -20
```

### Step 3: check your identity on the internet

```
# Replace yourdomain.com and 203.0.113.10 with yours
dig +short TXT yourdomain.com              # SPF: v=spf1 ...
dig +short TXT _dmarc.yourdomain.com       # DMARC: v=DMARC1; p=...
dig +short TXT selector._domainkey.yourdomain.com   # DKIM key
dig +short -x 203.0.113.10                 # PTR of your server's IP
dig +short mail.yourdomain.com             # must point back to that IP

# Can your server even reach other mail servers on port 25?
nc -vz -w 5 gmail-smtp-in.l.google.com 25
```

### Step 4: ask the receivers

- **Gmail Postmaster Tools**: shows your domain's spam rate, authentication pass rate and delivery errors, once you verify your domain.
- **DMARC reports**: add `rua=mailto:...` to your DMARC record and receivers send you daily reports of who sent mail as your domain and whether it passed.
- **Blocklists**: check your server IP against Spamhaus and similar lists.

### Step 5: follow the flowchart

Start at the top during your next outage · click any result box for details

Swipe the diagram sideways to see all of it.

### Or pick what you found

### Start with step 1

- You can't choose a fix without knowing the failure.
- Deploy the worker error logging and the mail.log checks today.
- Meanwhile, start SES setup in parallel. It takes days either way.

## 4. What "reliable" means, and what a fallback can't fix

"Is SES more reliable?" can't be answered until you split reliability into three separate questions. Each one covers a different part of the route.

### Availability

Is the sending endpoint up and accepting my mail right now?

SES helps a lot A managed service with a dedicated team. Your server: you are the on-call.

### Deliverability

Will receivers accept my mail and put it in the inbox?

SES helps partly Its shared IPs have history, but your **domain** reputation and DNS records go with you to any provider.

### Visibility

Do I find out what happened to each email?

SES helps a lot Structured events per email. Your server: logs and bounce emails you must parse yourself.

### Can you match SES with your own server?

| Capability | Your own SMTP (Postfix) | Effort to match SES |
| --- | --- | --- |
| Takes custody, writes to disk before replying OK | Built in | Easy |
| Looks up MX and delivers | Built in | Easy |
| Retries temporary failures | Built in. Postfix default queue lifetime is 5 days, far too long for an OTP. | Easy (tune it) |
| DKIM signing, TLS | OpenDKIM add-on, TLS config | Medium |
| Structured per-email events | Parse logs and DSN emails yourself | Medium |
| Suppression list, bounce/complaint tracking | Build it | Medium |
| IP reputation | Starts at zero; 10k a week is a thin history | Hard |
| Staying up | Your problem today | Hard |

### What Gmail demands of any sender

- All senders: SPF or DKIM, and the From domain must align with one of them.
- The sending IP must have a PTR record that matches. Without it, Gmail rate-limits you.
- Mail must travel over TLS, or Gmail rate-limits it.
- Over 5,000 messages a day to Gmail: SPF, DKIM *and* DMARC are all required.

Fact, from Google's Email sender guidelines (linked in Sources).

## 5. What SES is, from first principles

SES is an MTA you rent. It does the same job as your server, plus reputation policing and event reporting, and minus the on-call.

One password reset through SES, when Gmail is busy · note the retry, and the report that arrives later

### What it does at its hop

- **Takes custody** and replies OK (or returns a message ID from the API).
- **Delivers** to the recipient's MX server.
- **Retries soft bounces** for an extended period, then stops and reports a bounce. It does not retry hard bounces, except DNS lookup failures.
- **Lets you cap the retry window.** Since October 2024 you can set a custom maximum delivery time, which matters for OTPs.
- **Polices reputation.** It keeps a global suppression list of addresses that recently hard-bounced for any SES customer, and can pause accounts that harm the shared IPs.
- **Reports events** per email: send, delivery, bounce, complaint, delivery delay, reject, open, click.

### What it does not control

- Whether Gmail accepts the mail.
- Whether it lands in the inbox or in spam.
- Your DNS records and your sending habits.

### Before SES can send a single real email

1. **Verify an identity.** Prove you own `yourdomain.com` by adding DNS records.
2. **Easy DKIM.** SES gives you CNAME records. With them, SES signs mail as *your* domain, so DMARC passes through DKIM alignment.
3. **Custom MAIL FROM** (optional but recommended): a subdomain such as `bounce.yourdomain.com` so SPF also aligns with your domain.
4. **Leave the sandbox.** Every new account starts in it, separately in each region: only verified recipients, at most 200 messages per 24 hours, 1 per second. You request production access; AWS reviews it.

### Why this matters for a fallback

If you set this up on the day of an outage, you can't use SES that day. A fallback that hasn't completed steps 1 to 4 is not a fallback.

Setup path before SES can send real mail · takes days, so start before you need it

**1. Verify domain** DNS records prove you own yourdomain.com

**2. Easy DKIM** 3 CNAME records; SES signs as your domain

**3. Custom MAIL FROM** bounce.yourdomain.com, so SPF aligns too

**4. Leave the sandbox** request production access; AWS reviews it

Why Gmail trusts mail SES sends for you · trust comes from your DNS, not from SES

### Reputation limits SES enforces

| Metric | Recommended | Account review | Possible pause |
| --- | --- | --- | --- |
| Bounce rate (hard bounces only) | under 5% | 5% or more | 10% or more |
| Complaint rate (marked as spam) | under 0.1% | not listed | 0.5% or more |

Fact, from AWS SES docs and AWS re:Post knowledge center. OTP and password-reset mail rarely gets complaints; bad addresses are your main bounce risk.

### Two ways your code can talk to SES

|  | HTTPS API (SDK) | SMTP interface |
| --- | --- | --- |
| **Address** | SES API endpoint via `@aws-sdk/client-sesv2` | `email-smtp.ap-south-1.amazonaws.com`, ports 587 or 465 |
| **Credentials** | IAM role or access key with `ses:SendEmail` | SMTP username and password generated from an IAM user (different from access keys) |
| **What you get back** | A `MessageId` to match later events | A `250` reply; the message ID appears in the reply text |
| **Code change for you** | A second send function | Almost none: a second Nodemailer transport |
| **Is it "an AWS SMTP server"?** | No server of yours | An endpoint you connect to. You don't run, configure or own a server, and there's no mailbox. |

**Recommendation:** use the API. It returns a clean message ID, works with IAM roles, and its errors (throttling, quota) are structured.

## 6. Learning an email's fate: events, and where SNS fits

SES learns what happened after your call returns. It needs a way to tell you later, somewhere else. That's the only reason SNS appears.

Two paths · top row: the email itself; yellow dots: the news about it coming back

- **SNS** (Simple Notification Service): a publish/subscribe service. Something publishes a message to a *topic*; every subscriber of that topic gets a copy.
- **Configuration set**: a named group of rules you attach when sending. It says which events to publish, and where.
- **Event destination**: where SES publishes events. SNS is one option, not a requirement.

| Destination | Good for | Watch out |
| --- | --- | --- |
| **SNS → SQS** | Durable: events wait in a queue until your consumer reads them | One more service to monitor |
| **SNS → HTTPS** | Simple webhook into your app | If your endpoint is down for longer than SNS retries, events are lost. You must verify SNS signatures. |
| **EventBridge** | Routing rules, many targets | More concepts to learn |
| **Firehose** | Archive every event to S3 for analysis | Not real time |
| **CloudWatch** | Counters, graphs, alarms | Counts only; no per-email status |

Fact: these are the destinations in the SES API's EventDestination docs.

### Recommendation for you

- SES → SNS → **SQS**, read by a small consumer (it could even push into a BullMQ queue).
- Store SES's `MessageId` on your email row at send time, so each event finds its row.
- Only **Bounce** and **Complaint** need action (suppress the address). **Delivery** and **DeliveryDelay** update status and feed monitoring.

## 7. What "delivered" can prove

Each step down this ladder is harder to know. Below the line, no sender can know for sure.

You know

**Job completed** Your server (or SES) accepted custody. You know this instantly.

You can know

**Delivered** The recipient's server replied 250. SES reports it as a Delivery event; Postfix logs status=sent.

You can know

**Bounced / delayed** Rejected, or still being retried. Bounce and DeliveryDelay events, or DSN emails.

Sometimes

**Complained** The user pressed "Report spam". Only some providers send this back.

Below this line, no sender can see what happens

Never

**Inbox or spam** Decided by the receiver's filters. No signal ever comes back to a sender.

Unreliable

**Opened** Tracking pixels are blocked by some clients and pre-fetched by others (Apple Mail Privacy Protection).

You know

**Reset link clicked** Your own app sees it. The only proof a human got the email.

**Practical answer to "was it truly delivered?":** for a password reset, the best proof is *the user used the link*. Track "reset link clicked" in your own app. It's the only signal that means the mail reached a human.

## 8. How it all fits your architecture

Two designs. Which one is right depends on what step 3 finds.

### Option A: SES primary, your SMTP as fallback

Choose this if your diagnosis shows the outages come from running the server itself (crashes, memory, disk, one host), or from reputation, PTR or port 25 problems.

**Why:** the hard parts (uptime, reputation, events) become AWS's job. Your server only matters during a rare SES outage.

### Option B: your SMTP primary, SES as fallback

Choose this if your server is fixable and you want to keep it, or if you must keep mail on your own infrastructure.

**Cost:** you run two senders, a switch, and monitoring for both. SES must stay set up and tested even though it's rarely used.

**My recommendation** (an opinion, not a fact): at 10k emails a week with frequent outages, Option A is usually the better trade, unless step 3 shows a cheap fix for your server.

### The final architecture

Swipe the diagram sideways to see all of it.

### Rules the worker needs

| What happened | Meaning | What to do |
| --- | --- | --- |
| `ECONNECTION`, `ETIMEDOUT` before the message was sent | The sender is unreachable | Retry with backoff; count it towards opening the circuit (switching to the fallback) |
| Timeout *after* `DATA` was sent | Unknown: it may have been accepted | Retrying may send a duplicate. Acceptable for a reset if the email carries the same code each time. |
| `421` or `4xx` from the sender | Temporary | Retry with backoff; switch sender if it persists |
| `5xx` on `RCPT TO` (for example `550 5.1.1`) | Bad address, permanent | Mark as failed, suppress the address, **do not** retry or switch sender |
| `EAUTH`, or other 5xx at login or MAIL FROM | Your configuration is wrong | Alert a human; switching senders hides the bug |
| SES throttling or quota error | You're over your sending limit | Back off; request a quota increase |
| OTP already expired when the job runs | Sending it now only confuses the user | Drop the job (BullMQ `UnrecoverableError`) |

### Worker sketch

A sketch to show the shape, not drop-in code. It assumes Nodemailer, a database table for emails, and the circuit state stored in Redis so all workers share it.

```
import { Worker, UnrecoverableError } from 'bullmq';

const TRANSPORT = new Set(['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'ECONNREFUSED']);

function classify(err) {
  if (err.name === 'ThrottlingException') return 'throttled';        // SES API
  if (TRANSPORT.has(err.code)) return 'unreachable';
  const c = err.responseCode;
  if (c >= 400 && c < 500) return 'temporary';
  if (c >= 500 && /RCPT/i.test(err.command ?? '')) return 'bad-recipient';
  if (c >= 500 || err.code === 'EAUTH') return 'misconfigured';
  return 'unknown';
}

new Worker('email', async (job) => {
  const email = await db.emails.get(job.data.emailId);
  if (email.status !== 'queued') return;                 // idempotent: already handed off
  if (Date.now() > email.expiresAt)
    throw new UnrecoverableError('expired: never send a stale reset');

  const sender = (await circuit.isOpen()) ? fallback : primary;
  try {
    const providerId = await sender.send(email);          // SES MessageId or SMTP queue id
    await db.emails.update(email.id, { status: 'accepted', provider: sender.name, providerId });
    await circuit.recordSuccess(sender.name);
  } catch (err) {
    const kind = classify(err);
    await db.emails.update(email.id, { lastError: `${kind}: ${err.response ?? err.message}` });
    if (kind === 'bad-recipient') {
      await db.emails.update(email.id, { status: 'failed' });
      await suppression.add(email.to);
      throw new UnrecoverableError(err.message);
    }
    if (kind === 'misconfigured') alertHuman(err);       // don't silently fail over
    if (kind === 'unreachable' || kind === 'temporary') await circuit.recordFailure(sender.name);
    throw err;                                            // BullMQ retries with backoff
  }
}, { connection, concurrency: 10 });

// enqueue with: queue.add('send', { emailId }, { jobId: emailId, attempts: 6,
//   backoff: { type: 'exponential', delay: 2000 } })
```

### Switching over and back

The circuit breaker · a three-state switch shared by all workers (kept in Redis)

- **Open the circuit** (switch to the fallback) after, say, 5 "unreachable" or "temporary" failures within 60 seconds.
- **Half-open** after a cool-down: let one job try the primary. If it succeeds, close the circuit and switch back; if not, wait again.
- **Never switch on** a bad recipient or a misconfiguration. Those failures would follow you to any sender.
- **Test the fallback regularly**, for example by sending 1% of traffic through it, so it's known to work before you need it.

## 9. What it will cost

Prices checked on AWS pricing pages in November 2026. Change the inputs to see the calculation step by step.

Emails per week 10000

Share sent through SES (%) 100

SES pricing À la carte: $0.10 per 1,000

Average email size (KB) 32

Events per email (send, delivery, ...) 3

Estimated monthly cost

$4.49

| Emails per month: 10,000 × 52 ÷ 12 | 43,333 |
| --- | --- |
| Through SES: 43,333 × 100% | 43,333 |
| Sending: 43,333 ÷ 1,000 × $0.10 | $4.33 |
| Data: 43,333 × 32 KB = 1.32 GB × $0.12 | $0.16 |
| SNS publishes: 130,000 events (1M free) | $0.00 |
| SNS → SQS deliveries: no delivery charge | $0.00 |
| If you used SNS → HTTPS instead: 130,000 (100k free) | +$0.02 |
| Total per month (SQS route) | $4.49 |

### What the numbers rest on

- **Fact:** à la carte outbound is $0.10 per 1,000 emails, counted per recipient. Attachment data costs $0.12 per GB.
- **Fact:** new accounts, and accounts with no SES activity since June 2025, start on the **Essentials** plan ($0.16 per 1,000) from July 21, 2026. Accounts defaulted to Essentials can move to à la carte straight away. Pro ($105/month) and Enterprise ($500/month) add features you don't need.
- **Fact:** new AWS customers get up to $200 in credits usable on SES, within 12 months of creating the account.
- **Fact:** SNS gives 1 million publishes and 100,000 HTTP deliveries free each month. Deliveries to SQS have no delivery charge, but SQS's own request pricing applies (1 million requests a month are free).
- **Assumption:** the $0.12 per GB is applied to the whole message size here, as an upper bound. AWS labels it "attachment data".
- **Not included:** CloudWatch custom metrics, S3 storage, or data transfer if you send from EC2.

## 10. Failure cases: how to detect each, and how to respond

This includes the fallback itself and the event pipeline failing.

| Failure | How you detect it | How you respond |
| --- | --- | --- |
| **Worker can't reach your SMTP (A)** | ECONNREFUSED / ETIMEDOUT in worker logs; health probe fails | Retry with backoff; open the circuit and send through the fallback; alert |
| **Your SMTP queue grows (B)** | Queue-depth metric; age of oldest queued message | Alert. The worker can't see this, so only monitoring catches it. Fix the server; route new mail to SES |
| **Receivers defer your server (C)** | 421 / 4.7.x in mail.log; Postmaster Tools delivery errors | Fix PTR, TLS, SPF, DKIM; route Gmail-bound mail through SES while reputation recovers |
| **Bad address** | 550 5.1.1; SES Bounce event (Permanent) | Mark failed, suppress the address. Never retry, never fail over |
| **Authentication failing** | DMARC reports; Authentication-Results header on a test email | Fix DNS records; send a test to a Gmail account and read "Show original" |
| **Mail lands in spam (D)** | User reports; Postmaster Tools spam rate; seed tests | Check alignment, content, and links; can't be fixed by switching provider |
| **SES throttling or quota hit** | ThrottlingException / quota error from the API | Back off and retry; request a quota increase; spread sends |
| **SES account under review or paused** | Reputation metrics page; CloudWatch alarm on bounce or complaint rate | Fail over to your SMTP; clean your address list; request a review |
| **SES unreachable (regional outage)** | API timeouts and 5xx errors | Open the circuit; send through your SMTP. This is why a fallback is worth keeping |
| **Event pipeline down** | SQS queue age growing; emails "accepted" with no event after 30 minutes | SQS holds events while your consumer is down; fix the consumer and it catches up. Alert on stale "accepted" rows |
| **SNS → HTTPS endpoint down** | SNS delivery-failure metrics | Events can be lost after SNS stops retrying. Prefer SQS; if using HTTPS, add a dead-letter queue |
| **Duplicate sends** | Two provider IDs for one email ID | jobId = emailId; skip if status isn't "queued"; same code in every copy so duplicates are harmless |
| **Reset arrives after the code expired** | Delivery timestamp later than expiry | Check expiry before sending; set SES maximum delivery time; shorten Postfix maximal_queue_lifetime |
| **Redis / BullMQ down** | Enqueue errors in the API | Return an error the user can retry, or write the email row first and re-enqueue queued rows on recovery |

## 11. How your understanding changed

From your first questions to now.

| At the start | Now |
| --- | --- |
| A completed job means the email was sent. | **A completed job means my own server took custody. Everything after that is invisible unless something reports back.** |
| My SMTP is "down". | **"Down" is five different failures (A to E). Only one shows up as a worker error.** |
| SES is more reliable. | **SES is more available and more visible. Deliverability still depends on my domain and DNS.** |
| SES is a drop-in fallback. | **SES needs identity, DKIM, MAIL FROM and production access first. A fallback that isn't set up and tested isn't a fallback.** |
| Integrating SES gives me an AWS SMTP server. | **I get an SMTP endpoint and an API. No server to run, no mailbox.** |
| SNS is part of SES. | **SNS is one optional way to receive SES events. SNS → SQS is the durable choice.** |
| I can check if an email truly reached the inbox. | **No sender can see the inbox. "Delivered" means the receiver's server accepted it. "Link clicked" is the real proof.** |
| Cost is the main question. | **At my volume it's a few dollars a month. Engineering time and diagnosis are the real costs.** |

## 12. Five questions you should now answer on your own

Try each before opening the hint.

1. **A user's reset job is "completed" but they say they never got the email. List every place the email could be, and say which of them you can check.**

   Hint

   Your SMTP queue (check it), deferred or bounced by Gmail (your logs or SES events), accepted then spam-foldered (no sender can see it; ask the user), or delivered to a typo address (check the row).
2. **Your worker gets ETIMEDOUT from your SMTP. Do you fail over immediately? What changes if the timeout happened after DATA was sent?**

   Hint

   One timeout is a retry; a pattern opens the circuit. After DATA, the server may already hold the mail, so a retry can duplicate it. That's why the same code goes into every copy.
3. **You switch to SES and DMARC starts failing for your domain. Why, and which DNS records fix it?**

   Hint

   SES signs with an amazonses.com domain and uses its own MAIL FROM unless you set up Easy DKIM for your domain (CNAME records) and, ideally, a custom MAIL FROM subdomain.
4. **SES sends you a Delivery event, but the email is in spam. Which part was reliable, and which part failed?**

   Hint

   Availability and the handoff worked: Gmail accepted it. Deliverability to the inbox failed. That's about domain reputation, authentication and content, not the sender's uptime.
5. **Your SNS → HTTPS webhook was down for an hour. What did you lose, and how would you design it to lose nothing?**

   Hint

   Events SNS stopped retrying are gone, so some emails sit as "accepted" forever. Use SNS → SQS so events wait for you, and alert on accepted rows with no event.

## Next steps, in order

1. **Instrument the worker** (section 3, step 1). Deploy it before the next outage.
2. **Look at queue and logs** during that outage, and decide which of A to E you actually have.
3. **Audit DNS**: SPF, DKIM, DMARC with a `rua` report address, PTR. Verify your domain in Gmail Postmaster Tools.
4. **Start the SES setup now, in parallel**: domain identity, Easy DKIM, custom MAIL FROM, production access. It takes days, and you want it ready either way.

5. **Add the emails table**, one row per email, with status and provider ID. Enqueue with `jobId = emailId`.
6. **Choose Option A or B** based on what step 2 found.
7. **Wire SES events**: configuration set → SNS → SQS → consumer.
8. **Set alarms**: queue depth, failovers, bounce rate, accepted-without-event, reset links clicked.

When you've run step 2, bring the error codes and log lines back to the chat and we'll read them together.

### Sources

- [Amazon SES: Understanding email deliverability](https://docs.aws.amazon.com/ses/latest/DeveloperGuide/send-email-concepts-deliverability.html)
- [Amazon SES: Email sending concepts (soft and hard bounces)](https://docs.aws.amazon.com/ses/latest/DeveloperGuide/send-email-concepts.html)
- [Amazon SES: custom maximum delivery time (Oct 2024)](https://aws.amazon.com/about-aws/whats-new/2024/10/amazon-ses-configurability-maximum-delivery-time-emails)
- [Amazon SES: Request production access (sandbox limits)](https://docs.aws.amazon.com/console/ses/sandbox)
- [Amazon SES API v2: EventDestination](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_EventDestination.html)
- [Amazon SES: Reputation metrics messages](https://docs.aws.amazon.com/ses/latest/dg/reputationdashboardmessages.html) and [re:Post: account review and pause](https://www.repost.aws/knowledge-center/ses-resolve-account-review-pause)
- [Amazon SES pricing](https://aws.amazon.com/ses/pricing/) and [Amazon SNS FAQs (pricing)](https://aws.amazon.com/sns/faqs/)
- [Google: Email sender guidelines](https://support.google.com/mail/answer/81126) and [Email sender guidelines FAQ](https://support.google.com/mail/answer/14229414)

Not verified: how long SES retries a soft bounce by default. The docs say "an extended period"; a forum answer says 12 hours. Set your own maximum delivery time instead of relying on the default.