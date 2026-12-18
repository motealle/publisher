# قرارداد داده — sharif-office/v1

همه‌ی داده‌ها رکوردهای تخت‌اند: `{ id, rev, created, updated, ...fields }`. رکوردهای وابسته به یک برنامه فیلد `pid` دارند. همین مدل در مرورگر (localStorage) و روی سرور (جدول `records` در SQLite با ستون‌های `collection, id, data(JSON), rev, updated`) استفاده می‌شود.

| مجموعه | فیلدهای اصلی |
| --- | --- |
| `programs` | `title, subtitle, format, status(active/archived), date(YYYY-MM-DD), time, org, audience, problems[], outcomes[], valueLine, whyAttend[], bring[], faq[{q,a}], venue{name,address,map,capacity}, pricing{model(package/seat/free),package,seat,seats,min}, cert{issuer,contact,phone,status}, promo{key:todo/doing/done}, after{…}, channels{}, slug, published, hue, communityUrl` |
| `tasks` | `pid, stage, title, role, owner, due, status(todo/doing/review/done), ess, approval, approver(lead/chair/director), notes, reviewNote` |
| `speakers` | `pid, name, affiliation, topic, sessionTitle, reason, step, fee, feeNote, phone, email, photo, resume, bio, outline, slides, poster, rubric{useful,insight,fit,evidence,practice,output: 0..2}, rubricNote, nextFollow, declined, history[]` |
| `team` | `pid, role, name, status(needed/asked/confirmed), fee, from, to` |
| `budget` | `pid, kind(cost/revenue), cat, title, qty, amount, status(estimate/committed/paid)` |
| `agenda` | `pid, day, start(HH:MM), dur(min), kind, title, speakerId, notes` |
| `decisions` | `pid, question, context, options[{key,label,note}], status(open/decided), choice, comment, asked, decided, by` |
| `forms` | قالب `sharif-form/v1` (docs/form-schema.md) + `pid, slug, status(draft/open/closed)` |
| `responses` | `formId, pid, answers{qid:value}, meta{round,score,max,code,durationSec}` |
| `inquiries` | `code, service, name, org, phone, email, message, status(new/contacted/proposal/won/lost), notes` |
| `contacts` | `name, org, role, phone, email, stage(lead/client/participant/alumni/speaker/partner), tags[], notes, next` |
| `materials` | `pid, title, url, public` |
| `log` | `pid, text, who, at` |
| `settings` | یک رکورد با `id: "site"`: `officeName, parent, directorName, directorTitle, operatorName, tagline, phones[{label,value}], email, address, channels{}, services[{key,title}], intakePrefix, intakeStart` |

مراحل (`stage`): `discover, design, faculty, content, promo, ready, live, after`.
مراحل استاد (`step`): `candidate, approached, agreed, outline, reviewed, content, rehearsed, ready`.

## تغییر دادن از بیرون (Claude)
خروجی کامل: `{ "format": "sharif-office/v1", "records": { "<collection>": { "<id>": {…} } } }`.

بسته‌ی تغییر:
```json
{
  "format": "sharif-ops/v1",
  "note": "گزارش کوتاه برای سابقه",
  "ops": [
    { "op": "patch",  "collection": "tasks", "id": "ta_…", "data": { "status": "done" } },
    { "op": "put",    "collection": "decisions", "data": { "pid": "pr_…", "question": "…", "options": [{"key":"a","label":"…"}], "status": "open" } },
    { "op": "remove", "collection": "agenda", "id": "ag_…" }
  ]
}
```
`patch` فقط فیلدهای داده‌شده را عوض می‌کند؛ `put` بدون `id` رکورد تازه می‌سازد. بسته را در «داده و تبادل با Claude» بچسبانید.

## API سرور (`api/v1.php`, POST JSON)
- `login {user,password}` → `{token,user}`؛ `logout`
- `pull` → همه‌ی رکوردها؛ `put {collection,id,data,base}` (۴۰۹ اگر `base` قدیمی باشد)؛ `del {collection,id}`
- عمومی: `form.get {slug}`، `form.submit {slug,answers,meta}` → `{code}`، `form.results {slug}` (اگر نتایج عمومی باشد)، `page.get {slug}` (برنامه‌ی منتشرشده)
- مدیر: `users.list`، `users.save {name,display,role,password}`، `users.delete {name}`، `backup` → فایل SQLite (base64)
- نقش‌ها: `admin` همه‌چیز؛ `manager` همه‌ی داده؛ `director` و `team` همه جز تنظیمات سایت؛ `viewer` فقط خواندن.
