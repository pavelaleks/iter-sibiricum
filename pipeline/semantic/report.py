"""Сводный отчёт о расчёте: pipeline/semantic/REPORT.md (числа из work/*_report.json)."""
import datetime, json

from common import SITE, WORK


def j(n):
    f = WORK / f'{n}_report.json'
    return json.load(open(f, encoding='utf-8')) if f.exists() else None


def main():
    man = json.load(open(WORK / 'manifest.json'))
    L = ['# Смысловой слой: отчёт о расчёте', '', f'Собрано {datetime.date.today().isoformat()}. Окон: {man["units"]}; абзацев: {man["paras"]} из {man["all_paras"]} '
         f'(абзацы текста не короче {man["min_words"]} слов; окна до {man["max_words"]} слов). Контрольная сумма текстов: `{man["sha256"][:16]}`.', '']
    for title, n in (('Похожие фрагменты (bge-m3)', 'nn'), ('Кандидаты в заимствования', 'reuse'), ('Мотивы', 'motifs'),
                     ('Модель запроса для браузера', 'model'), ('Проверка поиска', 'eval')):
        r = j(n)
        L += [f'## {title}', '', '```json', json.dumps(r, ensure_ascii=False, indent=1) if r else 'нет данных', '```', '']
    (SITE / 'pipeline/semantic/REPORT.md').write_text('\n'.join(L), encoding='utf-8')
    print('\n'.join(L))


if __name__ == '__main__':
    main()
