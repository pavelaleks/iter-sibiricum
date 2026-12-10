"""Перенос названий мотивов из motif_labels.json в data/semantic/motifs.json без пересчёта векторов.

Название переносится, если у группы сохранились ключевые слова (не менее 3 из 10 первых совпадают с теми,
что были при названии); иначе группа остаётся без названия и печатается в списке «требуют названия».
"""
import json

from common import OUT, SITE, match_labels


def main():
    M = json.load(open(OUT / 'motifs.json', encoding='utf-8'))
    L = json.load(open(SITE / 'pipeline/semantic/motif_labels.json', encoding='utf-8'))
    LB = match_labels([c['kw'] for c in M['clusters']], L)
    need = []
    for c, lb in zip(M['clusters'], LB):
        lb = lb or {}
        c['ru'], c['en'], c['note'], c['note_en'] = lb.get('ru', ''), lb.get('en', ''), lb.get('note', ''), lb.get('note_en', '')
        if not lb:
            need.append(c['id'])
    with open(OUT / 'motifs.json', 'w', encoding='utf-8') as f:
        json.dump(M, f, ensure_ascii=False, separators=(',', ':'))
    print('названия применены; требуют названия:', need or 'нет')


if __name__ == '__main__':
    main()
