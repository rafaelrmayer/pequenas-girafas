"""Avalia a busca em consultas escritas depois de congelar as descrições."""

import json

from busca import EDITORIAL, load_catalog, search

QUERIES = (
    ("bicho que se esconde entre pedras debaixo d'água", "polvo"),
    ("bicho de oito braços", "polvo"),
    ("estrela que aquece a Terra", "sol"),
    ("o que aparece à noite e tem fases", "lua"),
    ("mundo redondo cercado por anéis", "planeta"),
    ("casquinha que protege um molusco", "concha"),
    ("pinheiro com tronco de madeira", "arvore"),
    ("fruta com gomos que dá suco", "laranja"),
    ("fruta com caroço e casca aveludada", "pessego"),
    ("lugar de areia à beira do mar", "praia"),
    ("onde ficam plantadas muitas flores", "jardim"),
    ("líquido que se bebe num copo", "agua"),
    ("gato de pelo preto", None),
    ("o ônibus passa pela praia", None),
    ("cachorro brincando na grama", None),
    ("computador para jogar", None),
)


def evaluate(words, editorial, min_coverage=0, weighted_coverage=False):
    first = top_three = false_matches = 0
    for query, expected in QUERIES:
        matches = search(
            words, query, descriptions=True, editorial=editorial,
            min_coverage=min_coverage, weighted_coverage=weighted_coverage,
        )
        ids = [word["id"] for word in matches[:3]]
        if expected is None:
            false_matches += bool(ids)
            if ids:
                print(f"  Fora do catálogo: {query} → {', '.join(ids)}")
            continue

        first += bool(ids and ids[0] == expected)
        top_three += expected in ids
        if not ids or ids[0] != expected:
            print(f"  {query} → {', '.join(ids) or 'sem resultado'} | esperado: {expected}")

    positives = sum(expected is not None for _, expected in QUERIES)
    negatives = len(QUERIES) - positives
    print(f"Primeira posição: {first}/{positives} | entre os três primeiros: {top_three}/{positives}")
    print(f"Consultas fora do catálogo com algum resultado: {false_matches}/{negatives}")


def main():
    words = load_catalog()
    editorial = json.loads(EDITORIAL.read_text(encoding="utf-8"))
    for title, entries in (("Descrições originais", None), ("Com descrições complementares", editorial)):
        print(f"\n{title}")
        evaluate(words, entries)

    for coverage in (1/3, 0.5, 0.75):
        print(f"\nCom descrições complementares e cobertura mínima de {coverage:.0%}")
        evaluate(words, editorial, min_coverage=coverage)
        print(f"\nCom descrições complementares e cobertura ponderada de {coverage:.0%}")
        evaluate(words, editorial, min_coverage=coverage, weighted_coverage=True)


if __name__ == "__main__":
    main()
