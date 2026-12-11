"""Compara a busca lexical existente e os embeddings no catálogo público."""
import csv
import json
import sys
from pathlib import Path

from experiment import MODEL_VERSION, THRESHOLD, embedding

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "busca-vocabulario"))
from busca import CATALOG, EDITORIAL, search  # noqa: E402


def load_inputs(cases_file="consultas-v1.tsv"):
    editorial = json.loads(EDITORIAL.read_text(encoding="utf-8"))
    themes = {}
    for path in sorted(CATALOG.glob("*.json")):
        catalog = json.loads(path.read_text(encoding="utf-8"))
        themes[catalog["theme"]["id"]] = catalog["words"]
    with (HERE / cases_file).open(encoding="utf-8", newline="") as file:
        cases = list(csv.DictReader(file, delimiter="\t"))
    if len(cases) != 60 or len({case["consulta"] for case in cases}) != 60:
        raise ValueError("O conjunto exige 60 consultas distintas")
    for theme, words in themes.items():
        scoped = [case for case in cases if case["tema"] == theme]
        ids = {word["id"] for word in words}
        if len(scoped) != 15 or sum(case["alvo"] == "-" for case in scoped) != 5:
            raise ValueError(f"Distribuição inválida em {theme}")
        if any(case["alvo"] != "-" and case["alvo"] not in ids for case in scoped):
            raise ValueError(f"Alvo fora do tema em {theme}")
    return themes, editorial, cases


def vector_index(words, editorial):
    index = {}
    for word in words:
        alternatives = word.get("pedagogy", {}).get("presentations", [])
        fields = [word["text"], word["alt"], editorial.get(word["id"], "")]
        fields.extend(item["alt"] for item in alternatives if item.get("alt"))
        index[word["id"]] = embedding(" ".join(fields))
    return index


def vector_search(query, index):
    vector = embedding(query)
    scores = [(sum(a * b for a, b in zip(vector, item, strict=True)), key)
              for key, item in index.items()]
    ranked = sorted(scores, key=lambda pair: (-pair[0], pair[1]))
    return [key for score, key in ranked if score >= THRESHOLD][:3]


def metrics(rows, method):
    positives = [row for row in rows if row["alvo"] != "-"]
    negatives = [row for row in rows if row["alvo"] == "-"]
    ranks = [row[method].index(row["alvo"]) + 1 for row in positives if row["alvo"] in row[method]]
    errors = sum(bool(row[method]) for row in negatives)
    return {
        "recall_at_3": len(ranks) / len(positives),
        "mrr_at_3": sum(1 / rank for rank in ranks) / len(positives),
        "falsos_positivos": errors / len(negatives),
        "acertos_top_3": len(ranks),
        "consultas_com_alvo": len(positives),
        "respostas_fora_do_catalogo": errors,
        "consultas_sem_alvo": len(negatives),
    }


def evaluate(cases_file="consultas-v1.tsv", extension=None):
    themes, editorial, cases = load_inputs(cases_file)
    if extension is not None:
        ids = {word["id"] for words in themes.values() for word in words}
        if set(extension) != ids or any(not isinstance(value, str) or not value.strip()
                                        for value in extension.values()):
            raise ValueError("A ampliação deve descrever todas as palavras do catálogo")
        editorial = {key: " ".join(filter(None, (editorial.get(key), value)))
                     for key, value in extension.items()}
    indices = {theme: vector_index(words, editorial) for theme, words in themes.items()}
    rows = []
    for case in cases:
        theme, query = case["tema"], case["consulta"]
        lexical = search(themes[theme], query, descriptions=True, editorial=editorial)
        rows.append({**case, "lexical": [word["id"] for word in lexical[:3]],
                     "vetorial": vector_search(query, indices[theme])})
    methods = ("lexical", "vetorial")
    totals = {method: metrics(rows, method) for method in methods}
    lexical, vector = totals["lexical"], totals["vetorial"]
    additional_hits = vector["acertos_top_3"] - lexical["acertos_top_3"]
    gain = 100 * additional_hits / vector["consultas_com_alvo"]
    return {
        "conjunto": Path(cases_file).stem,
        "modelo": MODEL_VERSION,
        "limiar_vetorial": THRESHOLD,
        "geral": totals,
        "por_tema": {theme: {method: metrics([r for r in rows if r["tema"] == theme], method)
                            for method in methods} for theme in themes},
        "ganho_recall_pontos_percentuais": round(gain, 2),
        "atingiu_meta_inicial": gain >= 10 and totals["vetorial"]["falsos_positivos"] <= .10,
        "consultas": rows,
    }


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--comparar-descricoes", action="store_true")
    args = parser.parse_args()
    if args.comparar_descricoes:
        extension = json.loads((HERE / "descricoes-v2.json").read_text(encoding="utf-8"))
        result = {name: evaluate("consultas-v2.tsv", extra)
                  for name, extra in (("original", None), ("ampliado", extension))}
    else:
        result = evaluate()
    print(json.dumps(result, indent=2, ensure_ascii=False))
