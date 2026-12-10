"""Облегчённая модель запроса для браузера: multilingual-e5-small (ONNX) с сокращённым словарём.

У исходной модели словарь на 250 тыс. частей слов почти на ста языках; матрица этих векторов — три четверти
веса модели (118 МБ в int8). Корпусу и запросам к нему нужны латиница и кириллица, поэтому словарь сокращается до:
  — всех частей слов, которые встречаются при разбиении текстов корпуса (с префиксом «passage: »);
  — всех частей из кириллицы (русские запросы) и одиночных знаков латиницы, кириллицы, греческого, цифр, пунктуации;
  — config.browser_model.latin_top самых частых частей из латиницы (современные слова в запросах);
  — служебных частей.
Тексты корпуса разбиваются в точности как исходной моделью (у оставшихся частей те же оценки, а все использованные
части сохранены). Новое слово в запросе может разбиться иначе — проверка ниже сравнивает векторы запросов
облегчённой и исходной модели.

Шаги: словарь → tokenizer.json с новой нумерацией → строки матрицы векторов в ONNX → квантование int8 (как у
исходной model_quantized.onnx) → проверка на запросах из eval/queries.json и контрольных фразах.

Выход: data/semantic/model/ (config.json, tokenizer.json, tokenizer_config.json, special_tokens_map.json,
onnx/model_quantized.onnx) — загружается библиотекой transformers.js с самого сайта, без внешних служб.
Отчёт: work/model_report.json.
"""
import copy, json, os, shutil, tempfile, unicodedata

import numpy as np

from common import OUT, SITE, WORK, conf, units

FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json']
CHECK = [
    'отношение европейских путешественников к шаманам', 'как жили остяки на Оби', 'торговля пушниной и водка',
    'ссыльные декабристы в Сибири', 'буддийские ламы у бурят', 'жестокость чиновников к инородцам',
    'кочевники в юртах', 'оспа и вымирание туземцев', 'русские крестьяне-переселенцы', 'гостеприимство якутов',
    'шаманский бубен и камлание', 'кяхтинская торговля чаем', 'обрусение и крещение инородцев',
    'Эвенки (тунгусы) и оленеводство в тайге', 'Каторга на Сахалине глазами иностранцев', 'Какими видели казахов британские авторы?',
    'colonial attitudes towards indigenous peoples', 'Schamanen und ihre Trommeln', 'les Iakoutes et le commerce des fourrures',
    'exiles on the road to Irkutsk', 'hospitality of the Buryats', 'Trans-Siberian railway construction',
    'smallpox epidemic among natives', 'Russification of the Kazakh steppe', 'missionaries baptising the Ostyaks',
]


def script_ok(ch):
    if ch == '▁':
        return True
    o = ord(ch)
    if o >= 0x3000:
        return False
    cat = unicodedata.category(ch)
    if cat[0] == 'L':
        n = unicodedata.name(ch, '')
        return n.startswith(('LATIN', 'CYRILLIC', 'GREEK'))
    return cat[0] in 'NPSZ' or cat == 'Mn'


def is_cyr(s):
    return any('CYRILLIC' in unicodedata.name(c, '') for c in s)


def is_latin_word(s):
    return any('LATIN' in unicodedata.name(c, '') for c in s)


def main():
    C = conf()['browser_model']
    from huggingface_hub import hf_hub_download
    from tokenizers import Tokenizer
    src = {}
    for f in FILES:
        try:
            src[f] = hf_hub_download(C['repo'], f)
        except Exception as e:   # special_tokens_map.json есть не во всех репозиториях
            if f in ('config.json', 'tokenizer.json'):
                raise
            print(f'нет файла {f}: {e.__class__.__name__}')
    src_onnx = hf_hub_download(C['repo'], 'onnx/model.onnx')
    src_q = hf_hub_download(C['repo'], 'onnx/model_quantized.onnx')
    tj = json.load(open(src['tokenizer.json'], encoding='utf-8'))
    vocab = tj['model']['vocab']
    V0 = len(vocab)
    tok0 = Tokenizer.from_file(src['tokenizer.json'])
    # 1. части, использованные текстами корпуса
    _, T = units()
    used = set()
    for k in range(0, len(T), 2000):
        for e in tok0.encode_batch(['passage: ' + t for t in T[k:k + 2000]]):
            used.update(e.ids)
    Q = json.load(open(SITE / 'pipeline/semantic/eval/queries.json', encoding='utf-8'))
    qtexts = [q['ru'] for q in Q] + [q['en'] for q in Q] + CHECK
    keep = set(range(4)) | used
    latin = []
    for i, (p, sc) in enumerate(vocab):
        s = p.replace('▁', '')
        if not all(script_ok(c) for c in p):
            continue
        if len(s) <= 1 or not any(unicodedata.category(c)[0] == 'L' for c in s) or is_cyr(s):
            keep.add(i)
        elif is_latin_word(s):
            latin.append((sc, i))
    latin.sort(reverse=True)
    keep.update(i for _, i in latin[:C['latin_top']])
    mask_id = next((t['id'] for t in tj['added_tokens'] if t['content'] == '<mask>'), None)
    if mask_id is not None:
        keep.add(mask_id)
    keep = sorted(keep)
    new = {o: n for n, o in enumerate(keep)}
    assert all(new[i] == i for i in range(4))
    # 2. tokenizer.json с новой нумерацией
    tj2 = copy.deepcopy(tj)
    tj2['model']['vocab'] = [vocab[i] for i in keep]
    tj2['model']['unk_id'] = new[tj['model']['unk_id']]
    for t in tj2['added_tokens']:
        t['id'] = new[t['id']]

    def remap(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k == 'ids' and isinstance(v, list):
                    o[k] = [new[x] for x in v]
                elif k == 'id' and isinstance(v, int) and v >= 4:
                    o[k] = new[v]
                else:
                    remap(v)
        elif isinstance(o, list):
            for v in o:
                remap(v)
    remap(tj2.get('post_processor'))
    md = OUT / 'model'
    if md.exists():
        shutil.rmtree(md)
    (md / 'onnx').mkdir(parents=True)
    json.dump(tj2, open(md / 'tokenizer.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    cfg = json.load(open(src['config.json']))
    cfg['vocab_size'] = len(keep)
    json.dump(cfg, open(md / 'config.json', 'w'), indent=1)
    for f in ('tokenizer_config.json', 'special_tokens_map.json'):
        if f in src:
            shutil.copy(src[f], md / f)
    # 3. ONNX: строки матрицы векторов частей слов, затем квантование
    import onnx
    from onnx import numpy_helper
    m = onnx.load(src_onnx)
    # строк в матрице может быть больше, чем частей в словаре (config.vocab_size, у e5-small — 250037 при 250002)
    VC = json.load(open(src['config.json']))['vocab_size']
    hit = [init for init in m.graph.initializer if len(init.dims) == 2 and init.dims[0] in (V0, VC)]
    assert len(hit) == 1, ([h.name for h in hit], [(i.name, list(i.dims)) for i in m.graph.initializer if len(i.dims) == 2][:8])
    W = numpy_helper.to_array(hit[0])
    hit[0].CopyFrom(numpy_helper.from_array(W[keep], hit[0].name))
    tmp = tempfile.mkdtemp()
    f32 = os.path.join(tmp, 'model.onnx')
    onnx.save(m, f32)
    from onnxruntime.quantization import QuantType, quantize_dynamic
    qpath = md / 'onnx/model_quantized.onnx'
    quantize_dynamic(f32, str(qpath), weight_type=QuantType.QUInt8, op_types_to_quantize=['MatMul', 'Gather'])
    # 4. проверка: разбиение запросов и векторы относительно исходной модели (fp32 PyTorch и исходной int8)
    import onnxruntime as ort
    from sentence_transformers import SentenceTransformer
    tok1 = Tokenizer.from_file(str(md / 'tokenizer.json'))
    ref = SentenceTransformer(C['ref_model'], device='cpu')
    texts = ['query: ' + t for t in qtexts]
    R = ref.encode(texts, normalize_embeddings=True)

    def run(path, tok):
        s = ort.InferenceSession(str(path), providers=['CPUExecutionProvider'])
        names = [i.name for i in s.get_inputs()]
        out = []
        for t in texts:
            e = tok.encode(t)
            feed = {'input_ids': np.array([e.ids], dtype=np.int64), 'attention_mask': np.array([e.attention_mask], dtype=np.int64)}
            if 'token_type_ids' in names:
                feed['token_type_ids'] = np.zeros_like(feed['input_ids'])
            h = s.run(None, {k: v for k, v in feed.items() if k in names})[0][0]
            v = h.mean(0)
            out.append(v / np.linalg.norm(v))
        return np.array(out)
    P1 = run(qpath, tok1)
    P0 = run(src_q, tok0)
    same_tok = [tok0.encode(t).tokens == tok1.encode(t).tokens for t in texts]
    c1, c0 = (P1 * R).sum(1), (P0 * R).sum(1)
    np.save(WORK / 'query_vec_browser.npy', P1[:2 * len(Q)])
    rep = {'vocab_from': V0, 'vocab_to': len(keep), 'used_by_corpus': len(used), 'latin_top': C['latin_top'],
           'size_mb': round(qpath.stat().st_size / 1e6, 1), 'size_orig_quantized_mb': round(os.path.getsize(src_q) / 1e6, 1),
           'tokenizer_mb': round((md / 'tokenizer.json').stat().st_size / 1e6, 1),
           'same_tokenization': f'{sum(same_tok)}/{len(texts)}',
           'cos_to_fp32_pruned': {'mean': round(float(c1.mean()), 4), 'min': round(float(c1.min()), 4)},
           'cos_to_fp32_orig_int8': {'mean': round(float(c0.mean()), 4), 'min': round(float(c0.min()), 4)},
           'diff_tokenization_examples': [texts[i] for i, s in enumerate(same_tok) if not s][:10]}
    json.dump(rep, open(WORK / 'model_report.json', 'w'), ensure_ascii=False, indent=1)
    # размер модели и словаря — в метаданные индекса (сайт показывает его перед загрузкой)
    im = OUT / 'ix/meta.json'
    if im.exists():
        M = json.load(open(im))
        M['model_mb'] = round((qpath.stat().st_size + (md / 'tokenizer.json').stat().st_size) / 1e6, 1)
        json.dump(M, open(im, 'w'), separators=(',', ':'))
    shutil.rmtree(tmp)
    print('модель для браузера:', json.dumps(rep, ensure_ascii=False))
    if c1.min() < 0.95:
        raise SystemExit('облегчённая модель заметно отличается от исходной: проверьте словарь')


if __name__ == '__main__':
    main()
