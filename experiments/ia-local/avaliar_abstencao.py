"""Calibra a cobertura lexical e mede a abstenção em consultas reservadas."""

import json

from avaliar_busca import HERE, load_inputs, metrics, search

from busca import tokens

REQUEST_WORDS = {"acha", "achar", "cartao", "encontrar", "mostra", "mostre", "onde",
                 "qual", "quero", "quem", "ver"}

THRESHOLDS = tuple(step / 20 for step in range(1, 21))
MIN_RETAINED = 0.8


def evaluate(themes, editorial, cases, threshold=0, weighted=False, *, anchor=False):
    rows = []
    for case in cases:
        matches = search(
            themes[case["tema"]], case["consulta"], descriptions=True, editorial=editorial,
            min_coverage=threshold, weighted_coverage=weighted,
        )
        if anchor and matches:
            terms = (term for term in tokens(case["consulta"]) if term not in REQUEST_WORDS)
            first = next(terms, "")
            if not search(themes[case["tema"]], first, descriptions=True, editorial=editorial):
                matches = []
        rows.append({**case, "resultados": [word["id"] for word in matches[:3]]})
    return metrics(rows, "resultados")


def run():
    themes, editorial, calibration = load_inputs("consultas-v2.tsv")
    _, _, holdout = load_inputs("consultas-v3.tsv")
    _, _, original = load_inputs()
    previous = {case["consulta"] for case in calibration + original}
    if previous.intersection(case["consulta"] for case in holdout):
        raise ValueError("O conjunto reservado contém consultas anteriores")

    extension = json.loads((HERE / "descricoes-v2.json").read_text(encoding="utf-8"))
    editorial = {key: " ".join(filter(None, (editorial.get(key), extra)))
                 for key, extra in extension.items()}
    baseline = evaluate(themes, editorial, calibration)
    candidates = []
    for weighted in (False, True):
        for threshold in THRESHOLDS:
            result = evaluate(themes, editorial, calibration, threshold, weighted)
            if result["acertos_top_3"] >= MIN_RETAINED * baseline["acertos_top_3"]:
                candidates.append((result, threshold, weighted))

    result, threshold, weighted = min(
        candidates + [(baseline, 0, False)],
        key=lambda candidate: (
            candidate[0]["respostas_fora_do_catalogo"], -candidate[0]["acertos_top_3"],
            -candidate[0]["mrr_at_3"], candidate[1], candidate[2],
        ),
    )
    return {
        "limiar": threshold,
        "cobertura_ponderada": weighted,
        "calibracao": {
            "referencia": baseline,
            "cobertura": result,
            "primeiro_termo": evaluate(themes, editorial, calibration, anchor=True),
        },
        "reservado": {
            "referencia": evaluate(themes, editorial, holdout),
            "cobertura": evaluate(themes, editorial, holdout, threshold, weighted),
            "primeiro_termo": evaluate(themes, editorial, holdout, anchor=True),
        },
    }


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
