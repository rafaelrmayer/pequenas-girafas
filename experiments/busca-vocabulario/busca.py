"""Busca lexical experimental sobre as palavras e descrições do catálogo local."""

import argparse
import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

EDITORIAL = Path(__file__).with_name("descricoes.json")
CATALOG = Path(__file__).resolve().parents[2] / "knowledge" / "vocabulary"
STOP_WORDS = {"a", "as", "o", "os", "um", "uma", "de", "do", "da", "com", "em", "e", "no", "na", "que"}
CASES = (
    ("peixe", "peixe"),
    ("maca", "maca"),
    ("aneis claros no espaco", "planeta"),
    ("ondas brancas", "mar"),
    ("cortada em cubos", "manga"),
    ("canteiros de flores", "jardim"),
    ("crateras no ceu escuro", "lua"),
    ("animal com tentáculos", "polvo"),
    ("astro que ilumina o dia", "sol"),
    ("molusco marinho com ventosas", "polvo"),
    ("satélite natural", "lua"),
    ("tronco lenhoso e copa", "arvore"),
    ("bicicleta elétrica", None),
)


def tokens(text):
    normalized = unicodedata.normalize("NFD", text.casefold())
    plain = "".join(char for char in normalized if not unicodedata.combining(char))
    return [term for term in re.findall(r"[a-z0-9]+", plain) if term not in STOP_WORDS]


def load_catalog():
    return [
        word
        for path in sorted(CATALOG.glob("*.json"))
        for word in json.loads(path.read_text(encoding="utf-8"))["words"]
    ]


def one_edit(first, second):
    if len(first) > len(second):
        first, second = second, first
    if len(second) - len(first) == 1:
        return any(first == second[:i] + second[i+1:] for i in range(len(second)))
    if len(first) != len(second):
        return False

    differences = [i for i, (a, b) in enumerate(zip(first, second)) if a != b]
    if len(differences) == 1:
        return True
    if len(differences) == 2:
        left, right = differences
        return right == left + 1 and first[left] == second[right] and first[right] == second[left]
    return False


def correct_term(term, vocabulary):
    if term in vocabulary or len(term) < 5:
        return term
    candidates = [candidate for candidate in vocabulary if one_edit(term, candidate)]
    return candidates[0] if len(candidates) == 1 else term


def search(words, query, descriptions, editorial=None, *, min_coverage=0, weighted_coverage=False, correct_typos=False):
    terms = set(tokens(query))
    if not terms:
        return []

    documents = {}
    for word in words:
        fields = [word["text"]]
        if descriptions:
            fields.append(word["alt"])
            fields.extend(item["alt"] for item in word.get("pedagogy", {}).get("presentations", []) if item.get("alt"))
        if editorial and word["id"] in editorial:
            fields.append(editorial[word["id"]])
        documents[word["id"]] = set(tokens(" ".join(fields)))

    counts = Counter(term for document in documents.values() for term in document)
    if correct_typos:
        terms = {correct_term(term, counts) for term in terms}
    weights = {term: math.log1p(len(words) / max(1, counts[term])) for term in sorted(terms)}
    total_weight = sum(weights.values())
    scores = {}
    for word_id, document in documents.items():
        matched = terms & document
        if not matched:
            continue
        score = sum(weights[term] for term in sorted(matched))
        coverage = score / total_weight if weighted_coverage else len(matched) / len(terms)
        if coverage >= min_coverage:
            scores[word_id] = score
    return sorted(
        (word for word in words if word["id"] in scores),
        key=lambda word: (-scores[word["id"]], len(documents[word["id"]]), word["id"]),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("consulta", nargs="?", help="Descrição curta de uma palavra do catálogo")
    args = parser.parse_args()
    words = load_catalog()
    editorial = json.loads(EDITORIAL.read_text(encoding="utf-8"))

    if args.consulta is not None:
        results = search(words, args.consulta, descriptions=True, editorial=editorial)[:3]
        print(", ".join(word["text"] for word in results) or "Nenhuma correspondência no catálogo.")
        return

    modes = [
        ("Somente nome", False, None),
        ("Nome e descrição", True, None),
        ("Nome, descrição e vocabulário editorial", True, editorial),
    ]
    for label, descriptions, editorial_words in modes:
        print(f"\n{label}")
        first = top_three = 0
        for query, expected in CASES:
            ids = [word["id"] for word in search(words, query, descriptions, editorial_words)[:3]]
            first += (ids[0] if ids else None) == expected
            top_three += expected in ids if expected is not None else not ids
            print(f"  {query} → {', '.join(ids) or 'sem resultado'} | esperado: {expected or 'sem resultado'}")
        print(f"Primeira posição: {first}/{len(CASES)} | entre os três primeiros: {top_three}/{len(CASES)}")


if __name__ == "__main__":
    main()
