# Смысловой слой: отчёт о расчёте

Собрано 2026-12-10. Окон: 108461; абзацев: 91104 из 144759 (абзацы текста не короче 20 слов; окна до 200 слов). Контрольная сумма текстов: `138c0b93632b2718`.

## Похожие фрагменты (bge-m3)

```json
{
 "paragraphs": 91104,
 "k": 10,
 "center_lang": true,
 "share_cross_lingual": 0.445,
 "median_top1": 0.684,
 "size_mb": 10.21
}
```

## Кандидаты в заимствования

```json
{
 "known_pairs": 334,
 "known_cos_q10": 0.641,
 "known_cos_median": 0.772,
 "threshold": 0.8,
 "threshold_cross_lingual": 0.74,
 "candidates": 17689,
 "kept": 1000,
 "cross_lingual": 604,
 "cross_lingual_other_author": 300,
 "same_author": 321,
 "verbatim_like": 10
}
```

## Мотивы

```json
{
 "k": 40,
 "sizes": [
  3456,
  3285,
  2993,
  2960,
  2924,
  2804,
  2758,
  2693,
  2648,
  2610,
  2579,
  2526,
  2483,
  2422,
  2400,
  2396,
  2337,
  2316,
  2304,
  2223,
  2164,
  2150,
  2118,
  2084,
  2084,
  2061,
  1996,
  1977,
  1956,
  1944,
  1943,
  1898,
  1890,
  1879,
  1877,
  1782,
  1761,
  1654,
  1590,
  1179
 ],
 "need_labels": [],
 "peoples": 38,
 "lang_purity_mean": 0.595
}
```

## Модель запроса для браузера

```json
{
 "vocab_from": 250002,
 "vocab_to": 98996,
 "used_by_corpus": 55586,
 "latin_top": 30000,
 "size_mb": 60.1,
 "size_orig_quantized_mb": 118.3,
 "tokenizer_mb": 3.7,
 "same_tokenization": "121/121",
 "cos_to_fp32_pruned": {
  "mean": 0.9942,
  "min": 0.9903
 },
 "cos_to_fp32_orig_int8": {
  "mean": 0.9967,
  "min": 0.993
 },
 "diff_tokenization_examples": []
}
```

## Проверка поиска

```json
{
 "queries": 48,
 "ivf_recall@20": {
  "8": 0.456,
  "16": 0.603,
  "32": 0.72
 },
 "nprobe_default": 16,
 "langs": {
  "lex": {
   "en": 0.548,
   "fr": 0.249,
   "de": 0.162,
   "it": 0.014,
   "da": 0.011,
   "fi": 0.006,
   "cs": 0.006,
   "pl": 0.004,
   "no": 0.001
  },
  "site_ru": {
   "en": 0.84,
   "de": 0.114,
   "fr": 0.019,
   "no": 0.016,
   "it": 0.009,
   "da": 0.002,
   "fi": 0.001
  },
  "bge_ru": {
   "en": 0.711,
   "fr": 0.117,
   "de": 0.071,
   "it": 0.024,
   "pl": 0.022,
   "da": 0.021,
   "fi": 0.014,
   "cs": 0.013,
   "no": 0.008
  },
  "site_en": {
   "en": 0.999,
   "de": 0.001
  },
  "bge_en": {
   "en": 0.872,
   "fr": 0.061,
   "de": 0.03,
   "it": 0.018,
   "pl": 0.006,
   "da": 0.006,
   "fi": 0.004,
   "no": 0.002
  }
 },
 "corpus_langs": {
  "en": 0.585,
  "de": 0.177,
  "fr": 0.136,
  "it": 0.024,
  "da": 0.02,
  "pl": 0.017,
  "fi": 0.017,
  "no": 0.016,
  "cs": 0.008
 },
 "overlap@10": {
  "site_ru~bge_ru": 0.1,
  "site_ru~lex": 0.013,
  "bge_ru~lex": 0.027,
  "site_ru~site_en": 0.131,
  "bge_ru~bge_en": 0.302
 }
}
```
