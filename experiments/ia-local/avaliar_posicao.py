"""Avalia as regras de abstenção com pares de consultas e paráfrases inéditas."""

import csv
import json

from avaliar_abstencao import evaluate
from avaliar_busca import HERE, load_inputs


def run():
    themes, editorial, _ = load_inputs()
    extension = json.loads((HERE / "descricoes-v2.json").read_text(encoding="utf-8"))
    editorial = {key: " ".join(filter(None, (editorial.get(key), extra)))
                 for key, extra in extension.items()}
    with (HERE / "consultas-v4.tsv").open(encoding="utf-8", newline="") as file:
        cases = list(csv.DictReader(file, delimiter="\t"))
    previous = {case["consulta"] for version in (1, 2, 3)
                for case in load_inputs(f"consultas-v{version}.tsv")[2]}
    queries = {case["consulta"] for case in cases}
    if len(cases) != 64 or len(queries) != 64 or queries & previous:
        raise ValueError("O conjunto exige 64 consultas inéditas e distintas")

    positives = [case for case in cases if case["grupo"] == "parafrase"]
    negatives = {group: [case for case in cases if case["grupo"] == group]
                 for group in ("inicio", "contexto")}
    expected = sorted((theme, word["id"]) for theme, words in themes.items() for word in words)
    if sorted((case["tema"], case["alvo"]) for case in positives) != expected:
        raise ValueError("Cada palavra do catálogo exige uma paráfrase")
    for rows in negatives.values():
        if len(rows) != 20 or any(case["alvo"] != "-" for case in rows):
            raise ValueError("Cada posição exige 20 consultas fora do catálogo")
        if any(sum(case["tema"] == theme for case in rows) != 5 for theme in themes):
            raise ValueError("Cada posição exige cinco consultas por tema")

    # As configurações são as mesmas publicadas no ensaio anterior.
    methods = {"referencia": {}, "cobertura": {"threshold": .15, "weighted": True},
               "primeiro_termo": {"anchor": True}}
    results = {}
    for method, options in methods.items():
        by_position = {group: evaluate(themes, editorial, positives + rows, **options)
                       for group, rows in negatives.items()}
        results[method] = {
            "acertos_top_3": by_position["inicio"]["acertos_top_3"],
            "parafrases": len(positives),
            "fora_do_catalogo": {
                group: f'{result["respostas_fora_do_catalogo"]}/{len(negatives[group])}'
                for group, result in by_position.items()
            },
        }
    return results


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
