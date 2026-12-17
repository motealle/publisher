# قالب فرم `sharif-form/v1`

هر فرم یک شیء JSON است. موتور فرم (`js/forms/engine.js`) آن را اجرا می‌کند، نتایج را نشان می‌دهد و در فرم‌ساز ویرایش می‌کند.
اعتبارسنجی ماشینی: [`form.schema.json`](form.schema.json) (JSON Schema 2020-12) و تابع `validateForm()` که پیام‌های فارسی می‌دهد.
نمونهٔ کامل با همهٔ انواع پرسش: [`example-form.json`](example-form.json) — اجرا: `form.html?src=docs/example-form.json`.

## ساختار کلی

```json
{
  "format": "sharif-form/v1",
  "id": "fo_x", "slug": "surah-needs",
  "title": "…", "description": "…",
  "kind": "survey", "status": "draft", "pid": null,
  "settings": { … },
  "questions": [ … ]
}
```

| فیلد | توضیح |
|---|---|
| `format` | همیشه `"sharif-form/v1"` |
| `id` | شناسهٔ یکتا، معمولاً با `fo_` شروع می‌شود |
| `slug` | نامک لاتین برای پیوند: `form.html?f=<slug>` (فقط `a-z 0-9 - _`) |
| `title`, `description` | عنوان و متن صفحهٔ شروع (`\n` = خط تازه) |
| `kind` | `survey` نظرسنجی، `quiz` آزمون، `poll` رأی‌گیری، `delphi` دلفی، `registration` ثبت‌نام، `intake` درخواست/جذب، `feedback` بازخورد، `decision` تصمیم |
| `status` | `draft` پیش‌نویس، `open` باز، `closed` بسته (فرم بسته پاسخ نمی‌پذیرد) |
| `pid` | شناسهٔ برنامه در سامانه یا `null` |

## تنظیمات (`settings`)

| کلید | پیش‌فرض | معنا |
|---|---|---|
| `oneByOne` | `true` | هر پرسش در یک صفحه (سبک Typeform)؛ `false` = همه در یک صفحه |
| `showProgress` | `true` | نوار پیشرفت |
| `publicResults` | `false` | نتایج برای عموم قابل دیدن است |
| `liveResults` | `false` | نتایج زنده برای نمایش روی پرده |
| `numbering` | `null` | کد پیگیری: `{"prefix":"SH-","start":1001}` → SH-1001، SH-1002، … |
| `anonymous` | `true` | به پاسخ‌دهنده گفته می‌شود پاسخ بی‌نام است |
| `thankYou` | متن پیش‌فرض | پیام صفحهٔ پایان |
| `accent` | `#2360b3` | رنگ اصلی (کد hex) |
| `round` | `1` | دور جاری (دلفی) |
| `prevStats` | `null` | آمار دور قبل (خروجی `summarize`) — فقط دلفی |
| `shuffleOptions` | `false` | ترتیب تصادفی گزینه‌ها |
| `showScore` | `true` | نمایش نمره و توضیح‌ها در پایان آزمون |

## پرسش‌ها (`questions[]`)

فیلدهای مشترک: `id` (لاتین، یکتا)، `type`، `title`، `help`، `required`، `placeholder`، `when`.

| `type` | نام | فیلدهای ویژه | مقدار پاسخ |
|---|---|---|---|
| `text` | پاسخ کوتاه | `placeholder` | رشته |
| `textarea` | پاسخ بلند | `placeholder` | رشته |
| `email` | ایمیل (بررسی قالب) | | رشته |
| `phone` | همراه ایرانی `09xxxxxxxxx` (`+98` پذیرفته و تبدیل می‌شود) | | رشته |
| `number` | عدد | `min`, `max` | عدد |
| `choice` | تک‌گزینه‌ای | `options`, `other` | رشتهٔ `value` |
| `multi` | چندگزینه‌ای | `options`, `other`, `maxSelect` | آرایهٔ `value`ها |
| `dropdown` | فهرست بلند با جست‌وجو | `options` | رشته |
| `rating` | ستاره | `max` (۲ تا ۱۰، پیش‌فرض ۵) | عدد |
| `scale` | طیف | `min`, `max` (حداکثر ۱۱ درجه)، `minLabel`, `maxLabel` | عدد |
| `nps` | شاخص توصیه ۰ تا ۱۰ | `minLabel`, `maxLabel` | عدد |
| `yesno` | بله/خیر | | `"yes"` یا `"no"` |
| `date` | تاریخ شمسی | | رشتهٔ `"1404/01/25"` |
| `ranking` | رتبه‌بندی | `options` | آرایهٔ `value`ها به ترتیب (اول = مهم‌ترین) |
| `statement` | متن توضیحی بدون پاسخ | | — |

* `options`: `[{"value":"a","label":"…"}]`. اگر فقط رشته بدهید (`["الف","ب"]`) همان رشته `value` و `label` می‌شود. مقدار `other` رزرو است.
* `other: true` گزینهٔ «سایر…» با متن آزاد می‌سازد؛ پاسخ به شکل `"other:متن کاربر"` ذخیره می‌شود.
* اعداد در ورودی با ارقام فارسی هم پذیرفته می‌شوند و لاتین ذخیره می‌شوند.

### آزمون (quiz)

روی هر پرسش: `correct` (برای `choice`/`dropdown` یک `value`؛ برای `multi` آرایه — باید دقیقاً همان مجموعه باشد؛ برای `ranking` آرایهٔ ترتیب درست؛ برای `yesno` `"yes"`/`"no"`؛ برای عددی یک عدد؛ برای متنی یک رشته یا آرایه‌ای از پاسخ‌های قابل قبول)، `points` (پیش‌فرض ۱) و `explain` (توضیح در صفحهٔ پایان).

## شرط‌ها (`when`)

پرسش فقط وقتی دیده می‌شود که شرط برقرار باشد:

```json
"when": { "all": [ { "q": "nps", "op": "lte", "value": 6 } ] }
"when": { "any": [ { "q": "status", "op": "in", "value": ["student", "faculty"] }, { "q": "age", "op": "lt", "value": 25 } ] }
```

| `op` | معنا |
|---|---|
| `eq` / `neq` | برابر / نابرابر (برای پاسخ آرایه‌ای یعنی «شامل هست/نیست») |
| `in` / `nin` | یکی از / هیچ‌یک از (`value` آرایه) |
| `gt` `gte` `lt` `lte` | مقایسهٔ عددی |
| `contains` | پاسخ متنی شامل متن است، یا پاسخ چندگزینه‌ای شامل آن گزینه |
| `answered` / `empty` | پاسخ داده شده / خالی (بدون `value`) |

قواعد: `q` فقط به پرسش‌های **قبلی** اشاره می‌کند؛ پرسش پنهان الزامی نیست و پاسخش (حتی اگر قبلاً داده شده) ذخیره نمی‌شود؛ پنهان شدن زنجیره‌ای است (اگر الف پنهان شود، شرطی که به الف وابسته است هم برقرار نیست).

## پاسخ (رکورد `responses`)

```json
{ "id": "re_…", "formId": "fo_x", "created": "2026-12-17T10:00:00Z",
  "answers": { "q1": "a", "q2": ["x","y"], "q3": 8 },
  "meta": { "round": 1, "score": 4, "max": 6, "code": "SH-1001", "durationSec": 95 } }
```

## دلفی و دورها

1. دور ۱ را با `kind: "delphi"` و `round: 1` اجرا کنید (طیف `scale` برای احتمال/اهمیت، `ranking` برای پیشران‌ها).
2. در صفحهٔ نتایج «بستن دور و شروع دور بعد» را بزنید: خروجی `summarize(form, responses, {round})` در `settings.prevStats` ذخیره و `round` یکی زیاد می‌شود.
3. در دور ۲ به بعد زیر هر پرسش پنلی آرام نشان داده می‌شود: «نظر جمع در دور قبل: میانه …، دامنهٔ میان‌چارکی …، n نفر» (برای گزینه‌ها درصد هر گزینه). نتایج هر دور جدا قابل دیدن است.

قالب `prevStats` (`sharif-form-stats/v1`):

```json
{ "format": "sharif-form-stats/v1", "formId": "fo_x", "round": 1, "count": 14,
  "questions": { "vod": { "type": "scale", "answered": 14, "distribution": {"1":0,"2":3,…},
                          "mean": 4.1, "median": 4, "q1": 3, "q3": 5, "min": 2, "max": 6, "sd": 1.2 },
                 "field": { "type": "choice", "answered": 14, "distribution": {"production":5,…} } } }
```

(برای `nps` فیلد `nps: {score, promoters, passives, detractors}`، برای متنی `texts`، برای رتبه‌بندی `avgRank`، برای پرسش دارای پاسخ درست `correctRate`.)

## پیوندها (`form.html`)

| نشانی | کار |
|---|---|
| `form.html` | فرم‌ساز مستقل (پیش‌نویس‌ها در مرورگر) |
| `form.html?f=<slug>` | فرم برخط (فقط نسخهٔ اصلی، نه `/t/NN/`) |
| `form.html?local=<id>` | فرم ذخیره‌شده در دادهٔ محلی سامانه |
| `form.html?src=<url.json>` | اجرای یک فایل JSON |
| `…&view=results` | نتایج؛ با `&live=1` نمایش زنده روی پرده |

## ساختن فرم با Claude / هوش مصنوعی

به مدل بگویید: «یک فرم با قالب `sharif-form/v1` طبق docs/form-schema.md بساز؛ فقط JSON بده.» سپس در فرم‌ساز «چسباندن JSON» یا زبانهٔ JSON را بزنید؛ ایرادها فارسی و دقیق نشان داده می‌شوند. نکته‌ها برای مدل:

* `id` پرسش‌ها کوتاه و لاتین و معنادار (`nps`, `org_name`)؛ `value` گزینه‌ها هم لاتین و پایدار باشد تا نتایج دورها قابل مقایسه بماند.
* شرط فقط به پرسش قبلی؛ برای مسیرهای جدا (مثل نوع خدمت) همهٔ پرسش‌های هر مسیر را با یک `when` به پرسش انتخاب مسیر وصل کنید.
* متن‌ها فارسی معیار با نیم‌فاصله؛ پرسش کوتاه، یک مفهوم در هر پرسش.

نمونهٔ کوچک:

```json
{ "format": "sharif-form/v1", "id": "fo_lunch", "slug": "lunch", "title": "ناهار همایش", "kind": "poll", "status": "open",
  "settings": { "liveResults": true },
  "questions": [
    { "id": "food", "type": "choice", "title": "کدام غذا؟", "required": true, "options": ["چلوکباب", "سبزی‌پلو با ماهی", "گیاهی"] },
    { "id": "why", "type": "text", "title": "چه غذای گیاهی‌ای؟", "when": { "all": [ { "q": "food", "op": "eq", "value": "گیاهی" } ] } } ] }
```
