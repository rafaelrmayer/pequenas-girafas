"""Compara a recuperação lexical com e sem correção experimental."""

import json

from avaliar import QUERIES
from busca import EDITORIAL, load_catalog, search

TYPO_CASES = (
    ("peqxe", "peixe"),
    ("carangueijo", "caranguejo"),
    ("casca e caroco de pessegoo", "pessego"),
    ("bicho de ventozas", "polvo"),
    ("pinherio com tronco", "arvore"),
    ("gommos da fruta", "laranja"),
    ("som de vidro", None),
    ("sangue", None),
)


def report(words, editorial, cases, correct_typos):
    first = recovered = false_matches = 0
    for query, expected in cases:
        results = search(words, query, descriptions=True, editorial=editorial, correct_typos=correct_typos)
        ids = [word["id"] for word in results[:3]]
        if expected is None:
            false_matches += bool(ids)
        else:
            first += bool(ids and ids[0] == expected)
            recovered += expected in ids
        if cases is TYPO_CASES:
            print(f"  {query} → {', '.join(ids) or 'sem resultado'}")

    positives = sum(expected is not None for _, expected in cases)
    print(f"Primeiro: {first}/{positives} | entre os três: {recovered}/{positives}")
    print(f"Fora do catálogo com resultado: {false_matches}/{len(cases) - positives}")


def main():
    words = load_catalog()
    editorial = json.loads(EDITORIAL.read_text(encoding="utf-8"))
    for correct_typos in (False, True):
        print("\nCorreção ativa" if correct_typos else "\nBusca padrão")
        print("Casos de digitação:")
        report(words, editorial, TYPO_CASES, correct_typos)
        print("Consultas anteriores:")
        report(words, editorial, QUERIES, correct_typos)


if __name__ == "__main__":
    main()
