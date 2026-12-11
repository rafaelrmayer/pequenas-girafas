"""Compara a busca lexical com a extração experimental de pedidos explícitos."""

import csv
import json
import re
import unicodedata

from avaliar_busca import HERE, load_inputs, metrics, search
from busca import tokens

REQUEST = re.compile(r"\b(?:gostaria de ver|preciso de|quero|mostre)\s+(.+)")
DESCRIPTIVE_HEADS = {"animal", "astro", "bicho", "coisa", "fruta", "lugar", "planta", "ponto"}


def requested_terms(query):
    # Mantém as palavras de ligação até encontrar a expressão de pedido.
    plain = "".join(char for char in unicodedata.normalize("NFD", query.casefold())
                    if not unicodedata.combining(char))
    match = REQUEST.search(plain)
    if match is None:
        return None
    return tokens(match[1])


def retrieve(words, query, editorial, *, structured=False):
    request = requested_terms(query) if structured else None
    if request is not None:
        if not request:
            return []
        names = {tuple(tokens(word["text"])): word["id"] for word in words}
        for name, word_id in names.items():
            if tuple(request[:len(name)]) == name:
                return [word_id]
        if request[0] not in DESCRIPTIVE_HEADS:
            return []
        query = " ".join(request)
    return [word["id"] for word in search(words, query, descriptions=True, editorial=editorial)[:3]]


def run():
    themes, editorial, _ = load_inputs()
    extension = json.loads((HERE / "descricoes-v2.json").read_text(encoding="utf-8"))
    editorial = {key: " ".join(filter(None, (editorial.get(key), extra)))
                 for key, extra in extension.items()}
    with (HERE / "consultas-v5.tsv").open(encoding="utf-8", newline="") as file:
        cases = list(csv.DictReader(file, delimiter="\t"))
    previous = {case["consulta"] for version in (1, 2, 3)
                for case in load_inputs(f"consultas-v{version}.tsv")[2]}
    with (HERE / "consultas-v4.tsv").open(encoding="utf-8", newline="") as file:
        previous.update(case["consulta"] for case in csv.DictReader(file, delimiter="\t"))
    queries = {case["consulta"] for case in cases}
    if len(cases) != 32 or len(queries) != 32 or queries & previous:
        raise ValueError("O conjunto exige 32 consultas inéditas e distintas")

    rows = []
    for case in cases:
        words = themes[case["tema"]]
        query = case["consulta"]
        expected_group = "pedido" if requested_terms(query) is not None else "descricao"
        if case["grupo"] != expected_group:
            raise ValueError(f"Grupo incompatível com o padrão de pedido: {case}")
        if case["alvo"] != "-" and case["alvo"] not in {word["id"] for word in words}:
            raise ValueError(f"Alvo fora do tema: {case}")
        rows.append({**case, "referencia": retrieve(words, query, editorial),
                     "estrutura": retrieve(words, query, editorial, structured=True)})
    return {
        "grupos": {group: {method: metrics([row for row in rows if row["grupo"] == group], method)
                           for method in ("referencia", "estrutura")}
                   for group in ("pedido", "descricao")},
        "consultas": rows,
    }


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
