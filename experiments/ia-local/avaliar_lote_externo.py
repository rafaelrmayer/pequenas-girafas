"""Avalia um lote independente fora do repositório e imprime métricas agregadas."""

import argparse
import csv
import hashlib
import json
import re
import unicodedata
from pathlib import Path

from avaliar_busca import HERE, metrics
from avaliar_pedidos import load_catalog, requested_phrase, retrieve, retrieve_with_modifiers

COLUMNS = ["tema", "alvo", "consulta"]
METHODS = ("referencia", "materiais", "composicao_qualificada")


def query_key(query):
    normalized = unicodedata.normalize("NFD", query.casefold())
    plain = "".join(char for char in normalized if not unicodedata.combining(char))
    return tuple(re.findall(r"\w+", plain))


def load_external(path, themes):
    previous = set()
    for fixture in HERE.glob("consultas-v*.tsv"):
        with fixture.open(encoding="utf-8", newline="") as file:
            previous.update(query_key(row["consulta"]) for row in csv.DictReader(file, delimiter="\t"))

    catalog = {theme: {word["id"] for word in words} for theme, words in themes.items()}
    seen = set()
    cases = []
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file, delimiter="\t")
        if reader.fieldnames != COLUMNS:
            raise ValueError("Cabeçalho esperado: tema, alvo, consulta, separados por tabulação")
        for row in reader:
            line = reader.line_num
            if None in row or any(not row[column] or not row[column].strip() for column in COLUMNS):
                raise ValueError(f"Linha {line}: preencha exatamente as três colunas")
            theme, target, query = (row[column].strip() for column in COLUMNS)
            if theme not in catalog or (target != "-" and target not in catalog[theme]):
                raise ValueError(f"Linha {line}: tema ou alvo incompatível com o catálogo")
            key = query_key(query)
            if not key or key in seen or key in previous:
                raise ValueError(f"Linha {line}: consulta vazia, repetida ou já usada no experimento")
            seen.add(key)
            cases.append({"tema": theme, "alvo": target, "consulta": query})
    if {case["alvo"] == "-" for case in cases} != {False, True}:
        raise ValueError("Inclua consultas com alvo e consultas fora do catálogo")
    return cases


def evaluate(path):
    themes, editorial = load_catalog()
    cases = load_external(path, themes)
    rows = []
    for case in cases:
        words, query = themes[case["tema"]], case["consulta"]
        baseline = retrieve(words, query, editorial)
        phrase = requested_phrase(query)
        materials = qualified = baseline
        if phrase is not None:
            materials = retrieve_with_modifiers(words, phrase, editorial, descriptive=True, materials=True)
            qualified = retrieve_with_modifiers(
                words, phrase, editorial, descriptive=True, materials=True, constructions=True,
                composition=True, qualified=True,
            )
        rows.append({"alvo": case["alvo"], "referencia": baseline,
                     "materiais": materials, "composicao_qualificada": qualified})
    return {
        "sha256_lote": hashlib.sha256(path.read_bytes()).hexdigest(),
        "consultas": len(rows),
        "metodos": {method: metrics(rows, method) for method in METHODS},
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lote", type=Path)
    args = parser.parse_args()
    try:
        result = evaluate(args.lote)
    except (OSError, ValueError, csv.Error) as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False, indent=2))
