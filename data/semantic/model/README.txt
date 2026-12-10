Модель запроса для поиска по смыслу (assets/semantic.js).

Основа: intfloat/multilingual-e5-small (Wang et al., 2024, «Multilingual E5 Text Embeddings»), лицензия MIT,
в экспорте ONNX Xenova/multilingual-e5-small. Изменения (pipeline/semantic/browser_model.py): словарь сокращён
с 250 002 до 98 996 частей слов (все части, встречающиеся в текстах корпуса, кириллица, 30 000 самых частых
латинских частей, одиночные знаки), матрица векторов частей слов сокращена соответственно, веса квантованы в int8.
Разбиение текстов корпуса совпадает с исходной моделью; близость векторов запросов к исходной модели (fp32) —
в среднем 0,994 (pipeline/semantic/REPORT.md).

Query model for search by meaning. Based on intfloat/multilingual-e5-small (MIT License), ONNX export by Xenova;
vocabulary pruned to the pieces used by the corpus, Cyrillic and frequent Latin pieces, weights quantised to int8.
