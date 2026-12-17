// Sharif form engine — public API. Format: sharif-form/v1 (docs/form-schema.md, docs/form.schema.json).
//
//   normalizeForm(json) → form             validateForm(form) → {ok, errors[], warnings[], byQuestion}
//   isVisible(q, answers) → bool           visibleQuestions(form, answers) → q[]
//   cleanAnswers(form, answers) → answers  validateAnswer(q, value) → message|null
//   scoreQuiz(form, answers) → {score, max, perQuestion}
//   summarize(form, responses, {round}?) → stats (also the Delphi settings.prevStats format)
//   toCSV(form, responses, {bom=true}?) → string
//   renderPlayer(el, form, {onSubmit, preview, compact, autofocus, startAt, globalKeys, allowRestart}) → controller
//   renderResults(el, form, responses, {live, onRefresh, projector, onNextRound, interval, round}) → controller
//   renderBuilder(el, form, {onChange, onSave, toolbarExtra}) → controller
//   FORM_TEMPLATES
//
// Only renderPlayer/renderResults/renderBuilder touch the DOM; everything else runs in Node.

export {
  FORMAT, STATS_FORMAT, TYPES, TYPE_META, KINDS, KIND_META, STATUSES, STATUS_META, OPS, OP_META, SETTINGS_DEFAULTS,
  normalizeForm, validateForm, isVisible, visibleQuestions, cleanAnswers, validateAnswer, evalCond,
  scoreQuiz, isCorrect, isQuizLike, summarize, toCSV, answerText, optionLabel, roundsOf,
  formatCode, faDigits, fmtNum, toLatinDigits, normalizePhone, isEmpty, slugify, randomId,
} from './core.js';
export { renderPlayer } from './player.js';
export { renderResults } from './results.js';
export { renderBuilder, describeWhen, newQuestion } from './builder.js';
export { FORM_TEMPLATES, templateForm } from './templates.js';
